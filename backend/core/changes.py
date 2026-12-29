"""Saves edits made in the app. One request holds every change from one action and is saved whole or not at all.

Each change names a collection, an id and either the full record ("put") or a deletion ("del").
Nothing here trusts the browser: every record is checked, and only its owner can touch it.
"""
import base64
import io
import json
import re
import uuid
from datetime import date

from django.conf import settings
from django.core.files.base import ContentFile
from django.db import transaction
from django.utils import timezone
from rest_framework import serializers as s

from . import mailer, plans
from .engine import DEFAULT_CUTOFF, score_resume
from .models import Attendance, Blog, Candidate, Category, Decision, Department, Employee, Interview, Job, User
from .security import Problem

TEXT = {'trim_whitespace': False, 'allow_blank': True}


class Criterion(s.Serializer):
    id = s.CharField(max_length=80)
    label = s.CharField(max_length=80)
    kind = s.ChoiceField(['must', 'nice'])


class Weights(s.Serializer):
    def get_fields(self):
        return {k: s.IntegerField(min_value=0, max_value=100) for k in ('must', 'nice', 'experience', 'education')}


class Window(s.Serializer):
    to, start, end = s.DateField(), s.TimeField(), s.TimeField()
    minutes, perDay = s.IntegerField(min_value=5, max_value=240), s.IntegerField(min_value=1, max_value=50)

    def get_fields(self):
        return {'from': s.DateField(), **super().get_fields()}

    def validate(self, d):
        if d['to'] < d['from']:
            raise s.ValidationError('The last interview day is before the first.')
        if (d['to'] - d['from']).days > 120:
            raise s.ValidationError('Interview dates can cover 120 days at most.')
        if d['end'] <= d['start']:
            raise s.ValidationError('Interviews end before they start.')
        return {'from': d['from'].isoformat(), 'to': d['to'].isoformat(), 'start': f"{d['start']:%H:%M}", 'end': f"{d['end']:%H:%M}", 'minutes': d['minutes'], 'perDay': d['perDay']}


class JobIn(s.Serializer):
    title, team, place = s.CharField(max_length=120), s.CharField(max_length=80, allow_blank=True), s.CharField(max_length=80, allow_blank=True)
    type = s.ChoiceField(['Onsite', 'Remote', 'Hybrid'])
    jd = s.CharField(max_length=20000, **TEXT)
    deadline = s.DateField()
    window, weights, criteria = Window(), Weights(), Criterion(many=True)
    autoSchedule = s.BooleanField()
    minYears, education, cutoff = s.IntegerField(min_value=0, max_value=40), s.IntegerField(min_value=0, max_value=4), s.IntegerField(min_value=0, max_value=100, default=DEFAULT_CUTOFF)

    def validate_criteria(self, v):
        if len(v) > 60:
            raise s.ValidationError('Use 60 skills at most.')
        if len({c['label'].lower() for c in v}) != len(v):
            raise s.ValidationError('A skill is listed twice.')
        return [dict(c) for c in v]


class Override(s.Serializer):
    score, reason = s.IntegerField(min_value=0, max_value=100), s.CharField(max_length=500)


class CandidateIn(s.Serializer):
    stage = s.ChoiceField([k for k, _ in Candidate.STAGES])
    notes = s.CharField(max_length=10000, **TEXT)
    override = Override(allow_null=True)
    email = s.EmailField(allow_blank=True, required=False)
    emailChecked = s.BooleanField(required=False)


class InterviewIn(s.Serializer):
    candidateId, date, start, end = s.UUIDField(), s.DateField(), s.TimeField(), s.TimeField()

    def validate(self, d):
        if d['end'] <= d['start']:
            raise s.ValidationError('The end is before the start.')
        return d


class EmployeeIn(s.Serializer):
    dept, name, email, position = s.UUIDField(), s.CharField(max_length=120), s.EmailField(), s.CharField(max_length=120)
    salary = s.DecimalField(max_digits=12, decimal_places=2, min_value=0)


class BlogIn(s.Serializer):
    title, summary, body = s.CharField(max_length=160), s.CharField(max_length=400), s.CharField(max_length=40000)
    category = s.UUIDField()
    image = s.CharField(max_length=2_500_000, allow_blank=True)


class NameIn(s.Serializer):
    name = s.CharField(max_length=60)


class LogIn(s.Serializer):
    roleId, cid = s.UUIDField(), s.UUIDField(allow_null=True, required=False)
    what = s.CharField(max_length=600)
    score = s.IntegerField(min_value=0, max_value=100, allow_null=True, required=False)


def check(kind, data):
    v = kind(data=data)
    v.is_valid(raise_exception=True)
    return v.validated_data


def owned(qs, pk, what):
    """A record of this account, deleted or not. Somebody else's looks the same as one that does not exist."""
    row = qs.filter(pk=pk).first()
    if not row:
        raise Problem(f'That {what} was not found. Reload the page.')
    return row


def free_id(model, pk):
    if getattr(model, 'everything', model.objects).filter(pk=pk).exists():
        raise Problem('That record belongs to another account.')


def may_mail(u):
    """New companies confirm their own address before the site writes to anyone for them."""
    return u.verified or not settings.MAIL_READY


def put_job(u, pk, d):
    v = check(JobIn, d)
    fields = dict(title=v['title'], team=v['team'], place=v['place'], type=v['type'], jd=v['jd'], deadline=v['deadline'], window=v['window'], weights=dict(v['weights']), criteria=v['criteria'],
                  auto_schedule=v['autoSchedule'], min_years=v['minYears'], education=v['education'], cutoff=v['cutoff'])
    row = Job.everything.filter(owner=u, pk=pk).first()
    if not row or row.deleted_at:
        plans.room_for_job(u)
    if row:
        Job.everything.filter(pk=pk).update(**fields, deleted_at=None)
    else:
        free_id(Job, pk)
        Job.objects.create(id=pk, owner=u, **fields)


def put_candidate(u, pk, d):
    v = check(CandidateIn, d)
    row = owned(Candidate.everything.filter(job__owner=u, job__deleted_at=None).select_related('job'), pk, 'CV')
    if row.deleted_at:
        plans.room_for_cvs(u, row.job, 1)
    email = v.get('email', row.email)
    checked = v.get('emailChecked', row.email_checked)
    if row.applicant_id:  # people who applied are always written to at their own account
        email, checked = row.email, row.email_checked
    row.stage, row.notes, row.override, row.email, row.email_checked, row.deleted_at = v['stage'], v['notes'], dict(v['override']) if v['override'] else None, email, checked, None
    row.save(update_fields=['stage', 'notes', 'override', 'email', 'email_checked', 'deleted_at'])


def put_interview(u, pk, d):
    v = check(InterviewIn, d)
    c = owned(Candidate.objects.filter(job__owner=u, job__deleted_at=None).select_related('job__owner', 'applicant'), v['candidateId'], 'CV')
    clash = Interview.objects.filter(candidate__job__owner=u, candidate__deleted_at=None, candidate__job__deleted_at=None, date=v['date'], start__lt=v['end'], end__gt=v['start']).exclude(candidate=c)
    if clash.exists():
        raise Problem('Another interview is booked at that time.')
    old = Interview.objects.filter(candidate=c).first()
    if old and (old.date, old.start, old.end) == (v['date'], v['start'], v['end']):
        return
    if not old:
        free_id(Interview, pk)
    i, _ = Interview.objects.update_or_create(candidate=c, defaults={'date': v['date'], 'start': v['start'], 'end': v['end'], 'reminded': False}, create_defaults={'id': pk, 'date': v['date'], 'start': v['start'], 'end': v['end']})
    if c.email and c.email_checked and may_mail(u):
        mailer.interview(c, i, 'moved' if old else None)


def del_interview(u, pk):
    i = Interview.objects.filter(pk=pk, candidate__job__owner=u).select_related('candidate__job__owner', 'candidate__applicant').first()
    if i:
        c = i.candidate
        upcoming = i.date >= timezone.localdate()
        i.delete()
        if upcoming and c.email and c.email_checked and may_mail(u):
            mailer.cancelled(c)


def put_department(u, pk, d):
    name = check(NameIn, d)['name']
    if Department.everything.filter(owner=u, pk=pk).update(name=name, deleted_at=None):
        return
    free_id(Department, pk)
    Department.objects.create(id=pk, owner=u, name=name)


def put_employee(u, pk, d):
    v = check(EmployeeIn, d)
    dept = owned(Department.objects.filter(owner=u), v['dept'], 'department')
    if Employee.objects.filter(department__owner=u, department__deleted_at=None, email__iexact=v['email']).exclude(pk=pk).exists():
        raise Problem('Another employee already uses this email.')
    fields = dict(department=dept, name=v['name'], email=v['email'], position=v['position'], salary=v['salary'])
    if Employee.everything.filter(department__owner=u, pk=pk).update(**fields, deleted_at=None):
        return
    free_id(Employee, pk)
    Employee.objects.create(id=pk, **fields)
    if may_mail(u):
        mailer.write(v['email'], f'You have been added at {u.name}', f"Hi {v['name']},\n\n{u.name} added you to {dept.name} as {v['position']}.\n\nIf this is a mistake, contact {u.email}.", 'Staff', u)


def put_attendance(u, pk, d):
    """pk is "date:employee"."""
    day, emp = pk.split(':', 1)
    try:
        day = date.fromisoformat(day)
    except ValueError:
        raise Problem('That date is not valid.')
    if day > timezone.localdate():
        raise Problem('Attendance cannot be marked for a future day.')
    e = owned(Employee.objects.filter(department__owner=u), uid(emp), 'employee')
    if d not in ('present', 'absent', 'leave'):
        raise Problem('Choose present, absent or leave.')
    Attendance.objects.update_or_create(employee=e, date=day, defaults={'status': d})


def del_attendance(u, pk):
    day, emp = pk.split(':', 1)
    Attendance.objects.filter(employee__department__owner=u, employee=uid(emp), date=date.fromisoformat(day)).delete()


def put_log(u, pk, d):
    v = check(LogIn, d)
    if Decision.objects.filter(pk=pk).exists():
        return
    job = owned(Job.objects.filter(owner=u), v['roleId'], 'job')
    c = Candidate.everything.filter(job=job, pk=v['cid']).first() if v.get('cid') else None
    Decision.objects.create(id=pk, job=job, candidate=c, who=mailer._name(c) if c else 'Removed candidate', what=v['what'], score=v.get('score'), by=u)


def put_publisher(u, pk, d):
    """Undo of removing a publisher."""
    User.objects.filter(pk=pk, added_by=u, kind='publisher').update(is_active=True)


def soft(model, path):
    return lambda u, pk: model.objects.filter(**{path: u, 'pk': pk}).update(deleted_at=timezone.now())


def del_candidate(u, pk):
    soft(Candidate, 'job__owner')(u, pk)


def del_job(u, pk):
    soft(Job, 'owner')(u, pk)


IMAGE = re.compile(r'^data:image/(?:jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$')


def put_blog(u, pk, d):
    v = check(BlogIn, d)
    row = Blog.everything.filter(pk=pk).first()
    if row and row.by_id != u.id:
        raise Problem('Only the person who wrote this blog can edit it.')
    cat = owned(Category.objects.all(), v['category'], 'category')
    row = row or Blog(id=pk, by=u)
    row.title, row.summary, row.body, row.category, row.deleted_at = v['title'], v['summary'], v['body'], cat, None
    m = IMAGE.match(v['image'])
    if m:
        from PIL import Image
        try:  # save a clean copy, so nothing but a picture can be stored
            im = Image.open(io.BytesIO(base64.b64decode(m[1])))
            im.thumbnail((1400, 1400))
            buf = io.BytesIO()
            im.convert('RGB').save(buf, 'JPEG', quality=82)
        except Exception:
            raise Problem('That picture could not be opened. Try a JPG or PNG.')
        row.image.save(f'{uuid.uuid4().hex}.jpg', ContentFile(buf.getvalue()), save=False)
    elif not v['image']:
        row.image = ''
    row.save()


def put_category(u, pk, d):
    name = check(NameIn, d)['name']
    if Category.objects.filter(name__iexact=name).exclude(pk=pk).exists():
        raise Problem('That category already exists.')
    Category.objects.update_or_create(pk=pk, defaults={'name': name})


def del_category(u, pk):
    if Blog.objects.filter(category=pk).exists():
        raise Problem('Move its blogs to another category first.')
    Category.objects.filter(pk=pk).delete()


def put_resume(u, pk, d):
    if not isinstance(d, dict) or len(json.dumps(d)) > 60000:
        raise Problem('That resume is too long to save.')
    text = lambda x, n=300: str(x or '')[:n]
    rows = lambda k, keys: [{f: text(r.get(f), 4000) for f in keys} for r in (d.get(k) or [])[:30] if isinstance(r, dict)]
    u.resume = {**{k: text(d.get(k), 4000 if k in ('summary', 'skills') else 200) for k in ('name', 'profession', 'email', 'phone', 'address', 'summary', 'skills')},
                'color': d.get('color') if re.fullmatch(r'#[0-9A-Fa-f]{6}', str(d.get('color'))) else '#0D2735',
                'experience': rows('experience', ('from', 'to', 'title', 'company', 'text')), 'education': rows('education', ('degree', 'school', 'end'))}
    u.save(update_fields=['resume'])


def del_user(u, pk):
    """Admin only. The account is closed and signed out; its records stay for 30 days."""
    t = User.objects.filter(pk=pk, is_active=True).exclude(pk=u.pk).first()
    if t and t.kind == 'admin':
        raise Problem('Admins can only be removed in Django admin.')
    if t:
        t.is_active = False
        t.save(update_fields=['is_active'])
        t.jobs.update(deleted_at=timezone.now())


def undel_user(u, pk, d):
    t = User.objects.filter(pk=pk, is_active=False).first()
    if t:
        t.is_active = True
        t.save(update_fields=['is_active'])


def nothing(u, pk, d=None):
    return None


RULES = {
    'company': {'roles': (put_job, del_job), 'candidates': (put_candidate, del_candidate), 'interviews': (put_interview, del_interview), 'departments': (put_department, soft(Department, 'owner')),
                'employees': (put_employee, soft(Employee, 'department__owner')), 'attendance': (put_attendance, del_attendance), 'log': (put_log, nothing),
                'users': (put_publisher, lambda u, pk: User.objects.filter(pk=pk, added_by=u, kind='publisher').update(is_active=False))},
    'applicant': {'resume': (put_resume, nothing)},
    'publisher': {'blogs': (put_blog, soft(Blog, 'by')), 'categories': (put_category, del_category)},
    'admin': {'users': (undel_user, del_user)},
}
# Things others depend on are saved first and removed last
ORDER = ['roles', 'departments', 'categories', 'candidates', 'employees', 'users', 'interviews', 'attendance', 'blogs', 'log', 'resume']


def uid(v):
    try:
        return uuid.UUID(str(v))
    except ValueError:
        raise Problem('That change could not be read. Reload the page.')


@transaction.atomic
def save(user, ops):
    user = User.objects.select_for_update().get(pk=user.pk)
    rules = RULES[user.kind]
    if not isinstance(ops, list) or len(ops) > 2000 or any(not isinstance(o, dict) for o in ops):
        raise Problem('That change could not be read. Reload the page.')
    for o in ops:
        if o.get('c') not in rules or o.get('op') not in ('put', 'del'):
            raise Problem('This account cannot do that.')
    key = lambda o: ORDER.index(o['c'])
    # Deleting first frees room, so moving something is never blocked by its old place
    for o in sorted((o for o in ops if o['op'] == 'del'), key=key, reverse=True) + sorted((o for o in ops if o['op'] == 'put'), key=key):
        pk = o.get('id') if o['c'] in ('attendance', 'resume') else uid(o.get('id'))
        if o['c'] == 'attendance' and ':' not in str(pk):
            raise Problem('That change could not be read. Reload the page.')
        rules[o['c']][0 if o['op'] == 'put' else 1](*((user, pk, o.get('v')) if o['op'] == 'put' else (user, pk)))


def final_score(c):
    """The score that counts: the one a person set, or the engine's."""
    return c.override['score'] if c.override else score_resume(c.text, c.job.rules(), c.added_at)['score']
