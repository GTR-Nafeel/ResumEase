import uuid

from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models
from django.utils import timezone


class UserManager(BaseUserManager):
    def create_user(self, email, password=None, **extra):
        user = self.model(email=email.strip().lower(), **extra)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra):
        return self.create_user(email, password, **{'name': 'Site admin', 'kind': 'admin', 'is_staff': True, 'is_superuser': True, 'verified': True, **extra})


class User(AbstractBaseUser, PermissionsMixin):
    KINDS = [('applicant', 'Applicant'), ('company', 'Company'), ('publisher', 'Publisher'), ('admin', 'Site admin')]
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email = models.EmailField(unique=True)
    name = models.CharField(max_length=120)
    kind = models.CharField(max_length=12, choices=KINDS, default='applicant')
    plan = models.CharField(max_length=12, default='trial')
    added_by = models.ForeignKey('self', null=True, blank=True, on_delete=models.SET_NULL, related_name='added')
    resume = models.JSONField(null=True, blank=True)
    verified = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    joined = models.DateTimeField(default=timezone.now)
    objects = UserManager()
    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = []

    def __str__(self):
        return f'{self.name} ({self.kind})'


class Alive(models.Manager):
    def get_queryset(self):
        return super().get_queryset().filter(deleted_at=None)


class Record(models.Model):
    """Deleting hides a record so it can be undone. `manage.py tidy` removes it for good after 30 days."""
    id = models.UUIDField(primary_key=True, default=uuid.uuid4)
    created = models.DateTimeField(auto_now_add=True)
    deleted_at = models.DateTimeField(null=True, blank=True, db_index=True)
    objects = Alive()
    everything = models.Manager()

    class Meta:
        abstract = True
        base_manager_name = 'everything'


class Job(Record):
    owner = models.ForeignKey(User, on_delete=models.CASCADE, related_name='jobs')
    title = models.CharField(max_length=120)
    team = models.CharField(max_length=80, blank=True)
    place = models.CharField(max_length=80, blank=True)
    type = models.CharField(max_length=8, choices=[(t, t) for t in ('Onsite', 'Remote', 'Hybrid')], default='Onsite')
    jd = models.TextField()
    deadline = models.DateField()
    window = models.JSONField()
    auto_schedule = models.BooleanField(default=True)
    criteria = models.JSONField(default=list)
    min_years = models.PositiveSmallIntegerField(default=0)
    education = models.PositiveSmallIntegerField(default=0)
    weights = models.JSONField(default=dict)
    cutoff = models.PositiveSmallIntegerField(default=70)

    def __str__(self):
        return self.title

    def rules(self):
        return {'criteria': self.criteria, 'minYears': self.min_years, 'education': self.education, 'weights': self.weights}


def cv_path(candidate, name):
    return f'cvs/{candidate.job_id}/{uuid.uuid4().hex}.{name.rsplit(".", 1)[-1].lower()[:5]}'


class Candidate(Record):
    STAGES = [('new', 'New'), ('review', 'In review'), ('interview', 'Interview'), ('offer', 'Offer'), ('rejected', 'Not moving on')]
    job = models.ForeignKey(Job, on_delete=models.CASCADE, related_name='candidates')
    applicant = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL, related_name='applications')
    text = models.TextField()
    file = models.FileField(upload_to=cv_path, blank=True, max_length=200)
    file_name = models.CharField(max_length=200)
    scanned = models.BooleanField(default=False)
    email = models.EmailField(blank=True)
    email_checked = models.BooleanField(default=True, help_text='False when the address was read from a photo and nobody has confirmed it.')
    stage = models.CharField(max_length=10, choices=STAGES, default='new')
    notes = models.TextField(blank=True)
    override = models.JSONField(null=True, blank=True)
    added_at = models.DateField()

    class Meta(Record.Meta):
        constraints = [models.UniqueConstraint(fields=['job', 'applicant'], condition=models.Q(deleted_at=None, applicant__isnull=False), name='one_application_per_job')]


class Interview(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4)
    candidate = models.OneToOneField(Candidate, on_delete=models.CASCADE, related_name='interview')
    date = models.DateField(db_index=True)
    start = models.TimeField()
    end = models.TimeField()
    reminded = models.BooleanField(default=False)


class Mail(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4)
    owner = models.ForeignKey(User, null=True, blank=True, on_delete=models.CASCADE, related_name='outbox', help_text='The company it was sent for.')
    reader = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL, related_name='inbox', help_text='The applicant who can read it on the site.')
    to = models.EmailField()
    subject = models.CharField(max_length=200)
    body = models.TextField()
    private = models.BooleanField(default=False, help_text='Holds a one-time link, so it is never shown on the site.')
    kind = models.CharField(max_length=20)
    status = models.CharField(max_length=8, default='waiting', choices=[(s, s) for s in ('waiting', 'sending', 'sent', 'failed')])
    tries = models.PositiveSmallIntegerField(default=0)
    created = models.DateTimeField(auto_now_add=True, db_index=True)


class Decision(models.Model):
    """The decision log. Entries are added and never changed."""
    id = models.UUIDField(primary_key=True, default=uuid.uuid4)
    job = models.ForeignKey(Job, on_delete=models.CASCADE, related_name='decisions')
    candidate = models.ForeignKey(Candidate, null=True, on_delete=models.SET_NULL)
    who = models.CharField(max_length=120)
    what = models.CharField(max_length=600)
    score = models.PositiveSmallIntegerField(null=True)
    by = models.ForeignKey(User, null=True, on_delete=models.SET_NULL)
    at = models.DateTimeField(auto_now_add=True)


class Department(Record):
    owner = models.ForeignKey(User, on_delete=models.CASCADE, related_name='departments')
    name = models.CharField(max_length=80)


class Employee(Record):
    department = models.ForeignKey(Department, on_delete=models.CASCADE, related_name='employees')
    name = models.CharField(max_length=120)
    email = models.EmailField()
    position = models.CharField(max_length=120)
    salary = models.DecimalField(max_digits=12, decimal_places=2)


class Attendance(models.Model):
    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name='attendance')
    date = models.DateField(db_index=True)
    status = models.CharField(max_length=8, choices=[(s, s) for s in ('present', 'absent', 'leave')])

    class Meta:
        constraints = [models.UniqueConstraint(fields=['employee', 'date'], name='one_mark_per_day')]


class Category(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4)
    name = models.CharField(max_length=60, unique=True)


class Blog(Record):
    by = models.ForeignKey(User, null=True, on_delete=models.SET_NULL, related_name='blogs')
    category = models.ForeignKey(Category, null=True, on_delete=models.SET_NULL, related_name='blogs')
    title = models.CharField(max_length=160)
    summary = models.CharField(max_length=400)
    body = models.TextField(max_length=40000)
    image = models.FileField(upload_to='blogs/', blank=True)
    at = models.DateTimeField(default=timezone.now)


class Comment(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4)
    blog = models.ForeignKey(Blog, on_delete=models.CASCADE, related_name='comments')
    parent = models.ForeignKey('self', null=True, blank=True, on_delete=models.CASCADE, related_name='replies')
    name = models.CharField(max_length=80)
    email = models.EmailField()
    text = models.TextField(max_length=3000)
    at = models.DateTimeField(default=timezone.now)


class Message(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4)
    name = models.CharField(max_length=80)
    email = models.EmailField()
    text = models.TextField(max_length=5000)
    at = models.DateTimeField(auto_now_add=True)


class Subscription(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4)
    company = models.ForeignKey(User, on_delete=models.CASCADE, related_name='subscriptions')
    plan = models.CharField(max_length=12)
    yearly = models.BooleanField(default=False)
    at = models.DateTimeField(default=timezone.now)
