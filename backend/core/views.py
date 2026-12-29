import mimetypes
from pathlib import Path

from django.conf import settings
from django.contrib.auth import authenticate, login, logout, update_session_auth_hash
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import PasswordResetTokenGenerator, default_token_generator
from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.http import FileResponse, Http404, HttpResponse
from django.utils import timezone
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework import serializers as s
from rest_framework.decorators import api_view, parser_classes, permission_classes, throttle_classes
from rest_framework.parsers import MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from . import changes, mailer, plans, state
from .changes import check, final_score, owned
from .engine import parse_resume
from .extract import ReadError, read_file, tidy
from .models import Blog, Candidate, Comment, Interview, Job, Message, Subscription, User
from .schedule import plan_interviews
from .security import LoginAccountLimit, LoginLimit, Problem, kind, limit


def everything(request, **extra):
    """Every change answers with fresh data, so the screen always shows what was really saved."""
    return Response({**extra, 'state': state.for_user(request.user)})


# ---------- Accounts ----------

class VerifyToken(PasswordResetTokenGenerator):
    key_salt = 'resumease.verify'

    def _make_hash_value(self, user, timestamp):
        return f'{user.pk}{user.verified}{user.email}{timestamp}'


verify_token = VerifyToken()


def link(user, page, maker):
    return f'{settings.SITE_URL}/#{page}-{urlsafe_base64_encode(force_bytes(user.pk))}-{maker.make_token(user)}'


def from_link(uid):
    try:
        return User.objects.get(pk=force_str(urlsafe_base64_decode(uid)), is_active=True)
    except (User.DoesNotExist, ValueError, OverflowError, ValidationError):
        return None


def send_verify(user):
    mailer.write(user.email, 'Confirm your email for ResumEase', f'Hi {user.name},\n\nOpen this link to confirm your email address:\n\n{link(user, "verify", verify_token)}\n\nIf you did not sign up, ignore this message.\n\nResumEase', 'Account', private=True)


def must_be_verified(user):
    if settings.MAIL_READY and not user.verified:
        raise Problem('Confirm your email address first. We sent you a link.')


def good_password(password, user=None):
    try:
        validate_password(password, user)
    except ValidationError as e:
        raise Problem(' '.join(e.messages))


class SignUp(s.Serializer):
    name, email, password = s.CharField(max_length=120), s.EmailField(), s.CharField(max_length=128, trim_whitespace=False)
    kind = s.ChoiceField(['applicant', 'company'])


class SignIn(s.Serializer):
    email, password = s.CharField(max_length=254), s.CharField(max_length=128, trim_whitespace=False)


@ensure_csrf_cookie
@api_view(['GET'])
@permission_classes([AllowAny])
def me(request):
    return everything(request)


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([limit('signup')])
def sign_up(request):
    v = check(SignUp, request.data)
    email = v['email'].lower()
    if User.objects.filter(email=email).exists():
        raise Problem('That email already has an account. Log in instead.')
    good_password(v['password'], User(name=v['name'], email=email))
    with transaction.atomic():
        try:
            user = User.objects.create_user(email, v['password'], name=v['name'], kind=v['kind'])
        except IntegrityError:
            raise Problem('That email already has an account. Log in instead.')
        send_verify(user)
    login(request, user)
    return everything(request)


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([LoginLimit, LoginAccountLimit])
def sign_in(request):
    v = check(SignIn, request.data)
    user = authenticate(request, username=v['email'].strip().lower(), password=v['password'])
    if not user:
        raise Problem('The email or password is wrong.')
    login(request, user)
    return everything(request)


@api_view(['POST'])
@permission_classes([AllowAny])
def sign_out(request):
    logout(request)
    return everything(request)


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([limit('reset')])
def forgot(request):
    """Answers the same way whether or not the account exists."""
    user = User.objects.filter(email=str(request.data.get('email', '')).strip().lower(), is_active=True).first()
    if user:
        mailer.write(user.email, 'Reset your ResumEase password', f'Hi {user.name},\n\nOpen this link to choose a new password. It works for two days and only once:\n\n{link(user, "reset", default_token_generator)}\n\nIf you did not ask for this, ignore this message.\n\nResumEase', 'Account', private=True)
    return Response({'ok': True, 'mail': settings.MAIL_READY})


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([limit('login')])
def reset(request):
    user = from_link(str(request.data.get('uid', '')))
    if not user or not default_token_generator.check_token(user, str(request.data.get('token', ''))):
        raise Problem('This link has expired or was already used. Ask for a new one.')
    password = str(request.data.get('password', ''))
    good_password(password, user)
    user.set_password(password)
    user.verified = True  # the link reached their inbox
    user.save()
    login(request, user, 'django.contrib.auth.backends.ModelBackend')
    return everything(request)


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([limit('login')])
def verify(request):
    user = from_link(str(request.data.get('uid', '')))
    if not user or not (user.verified or verify_token.check_token(user, str(request.data.get('token', '')))):
        raise Problem('This link has expired. Log in and ask for a new one.')
    User.objects.filter(pk=user.pk).update(verified=True)
    if request.user.is_authenticated:
        request.user.refresh_from_db()
    return everything(request)


@api_view(['POST'])
@throttle_classes([limit('reset')])
def verify_again(request):
    if not request.user.verified:
        send_verify(request.user)
    return Response({'ok': True})


@api_view(['PATCH', 'DELETE'])
@throttle_classes([limit('login')])
def account(request):
    u = request.user
    if request.method == 'DELETE':
        if not u.check_password(str(request.data.get('password', ''))):
            raise Problem('That password is wrong.')
        if u.kind == 'admin':
            raise Problem('Admin accounts are removed in Django admin.')
        with transaction.atomic():
            for c in Candidate.everything.filter(applicant=u) | Candidate.everything.filter(job__owner=u):
                c.file.delete(save=False)
            Candidate.everything.filter(applicant=u).delete()
            logout(request)
            User.objects.filter(pk=u.pk).delete()
        request.user = type('Gone', (), {'is_authenticated': False, 'kind': None})()
        return everything(request)
    if 'password' in request.data:
        if not u.check_password(str(request.data.get('current', ''))):
            raise Problem('Your current password is wrong.')
        good_password(str(request.data['password']), u)
        u.set_password(str(request.data['password']))
        u.save()
        update_session_auth_hash(request, u)
    if 'name' in request.data:
        name = str(request.data['name']).strip()[:120]
        if not name:
            raise Problem('Enter a name.')
        u.name = name
        u.save(update_fields=['name'])
    return everything(request)


# ---------- Saving ----------

@api_view(['POST'])
def save_changes(request):
    changes.save(request.user, request.data.get('ops'))
    return Response({'ok': True, 'side': state.for_user(request.user) if request.data.get('fresh') else None})


# ---------- Jobs, CVs and interviews ----------

def store_cv(job, name, text, scanned, raw=None, applicant=None):
    email = applicant.email if applicant else parse_resume(text)['email'].lower()
    try:
        s.EmailField().run_validation(email)
    except s.ValidationError:
        email = ''
    c = Candidate(job=job, applicant=applicant, text=text, file_name=name[:200], scanned=scanned, email=email, email_checked=bool(applicant) or not scanned, added_at=timezone.localdate())
    if raw is not None:
        from django.core.files.base import ContentFile
        c.file.save(name, ContentFile(raw), save=False)
    c.save()
    return c


def read_upload(f):
    if f.size > settings.MAX_FILE:
        raise ReadError('Larger than 10 MB. Export a smaller file.')
    raw = f.read()
    text, scanned = read_file(f.name, raw)
    return text, scanned, raw


@api_view(['POST'])
@permission_classes([kind('company')])
@throttle_classes([limit('upload')])
@parser_classes([MultiPartParser])
def add_cv(request, job_id):
    """One CV per request, as a file or pasted text, so a bad file never spoils the rest."""
    job = owned(Job.objects.filter(owner=request.user), job_id, 'job')
    f, pasted = request.FILES.get('file'), request.data.get('text')
    plans.room_for_cvs(request.user, job, 1)
    try:
        text, scanned, raw = read_upload(f) if f else (tidy(str(pasted or ''))[:60000], False, None)
    except ReadError as e:
        raise Problem(str(e))
    if len(text) < 40:
        raise Problem('There is not enough text here to read.')
    with transaction.atomic():
        User.objects.select_for_update().get(pk=request.user.pk)
        plans.room_for_cvs(request.user, job, 1)
        email = parse_resume(text)['email'].lower()
        if (email and job.candidates.filter(email__iexact=email).exists()) or job.candidates.filter(text=text).exists():
            raise Problem('Already added to this job. The same CV or email address is there.')
        c = store_cv(job, f.name if f else 'Pasted text', text, scanned, raw)
    return Response({'candidate': state.candidate(c)})


def book(owner, job, people):
    """Book people into free slots and email them. Call inside a transaction."""
    taken = [(i.candidate.job_id, i.date, i.start, i.end) for i in Interview.objects.filter(candidate__job__owner=owner, candidate__deleted_at=None, candidate__job__deleted_at=None).select_related('candidate')]
    slots, left = plan_interviews(job.window, people, job.id, taken, timezone.localtime().replace(tzinfo=None))
    quiet = 0
    for c, day, start, end in slots:
        i = Interview.objects.create(candidate=c, date=day, start=start, end=end)
        c.stage = 'interview'
        c.save(update_fields=['stage'])
        if c.email and c.email_checked:
            mailer.interview(c, i)
        else:
            quiet += 1
    return len(slots), len(left), quiet


@api_view(['POST'])
@permission_classes([kind('applicant')])
@throttle_classes([limit('upload')])
@parser_classes([MultiPartParser])
def apply(request, job_id):
    u = request.user
    must_be_verified(u)
    job = owned(Job.objects.filter(owner__is_active=True).select_related('owner'), job_id, 'job')
    if job.deadline < timezone.localdate():
        raise Problem('This job is closed.')
    f = request.FILES.get('file')
    try:
        text, scanned, raw = read_upload(f) if f else (tidy(str(request.data.get('text') or ''))[:60000], False, None)
    except ReadError as e:
        raise Problem(str(e))
    if len(text) < 40:
        raise Problem('There is not enough in this resume yet. Add your experience and skills first.')
    with transaction.atomic():
        owner = User.objects.select_for_update().get(pk=job.owner_id)
        if job.candidates.filter(applicant=u).exists():
            raise Problem('You have already applied for this job.')
        room = plans.of(owner)['cvs']
        if room is not None and job.candidates.count() >= room:
            raise Problem('This job has all the applications it can take right now.')
        c = store_cv(job, f.name if f else 'Built with ResumEase', text, scanned, raw, u)
        score = final_score(c)
        passed = score >= job.cutoff
        mailer.write(u.email, f'Your application for {job.title}', f'Dear {u.name},\n\n' + (f'Your application has been shortlisted. Your CV matched the job at {score}%.' if passed else f'Thank you for applying. Your CV matched the job at {score}%, below the {job.cutoff}% needed for automatic shortlisting. A person can still review it.') + f'\n\n{owner.name}', 'Application', owner, u)
        if passed and job.auto_schedule:
            book(owner, job, [c])
    return everything(request, id=str(c.id))


def chosen(request, job):
    ids = request.data.get('candidates')
    if not isinstance(ids, list) or not 0 < len(ids) <= 500:
        raise Problem('Choose at least one candidate.')
    ids = [changes.uid(i) for i in ids]
    rows = {c.id: c for c in job.candidates.filter(id__in=ids).select_related('applicant', 'job__owner')}
    return [rows[i] for i in ids if i in rows]


@api_view(['POST'])
@permission_classes([kind('company')])
@throttle_classes([limit('mail')])
@transaction.atomic
def schedule(request, job_id):
    must_be_verified(request.user)
    owner = User.objects.select_for_update().get(pk=request.user.pk)
    job = owned(Job.objects.filter(owner=owner), job_id, 'job')
    people = [c for c in chosen(request, job) if not Interview.objects.filter(candidate=c).exists()]
    n, left, quiet = book(owner, job, people)
    if not n:
        raise Problem('No free slots. Widen the interview dates or the daily limit for this job.' if people else 'They already have interviews.')
    return everything(request, booked=n, left=left, quiet=quiet)


@api_view(['POST'])
@permission_classes([kind('company')])
@throttle_classes([limit('mail')])
@transaction.atomic
def send_results(request, job_id):
    must_be_verified(request.user)
    job = owned(Job.objects.filter(owner=request.user).select_related('owner'), job_id, 'job')
    sent = skipped = 0
    for c in chosen(request, job):
        if not (c.email and c.email_checked):
            skipped += 1
            continue
        name = c.applicant.name if c.applicant else mailer._name(c)
        i = Interview.objects.filter(candidate=c).first()
        ok = c.stage != 'rejected' and final_score(c) >= job.cutoff
        body = f'You have been shortlisted for {job.title}.' if ok else f'Thank you for applying for {job.title}. We are not taking your application further.'
        if ok and i:
            body += f'\n\nYour interview is on {mailer.long_date(i.date)}, {i.start:%H:%M} to {i.end:%H:%M}.'
        mailer.write(c.email, f'Your application for {job.title}', f'Dear {name},\n\n{body}\n\n{job.owner.name}', 'Result', job.owner, c.applicant)
        sent += 1
    if not sent:
        raise Problem('None of these have a confirmed email address.')
    return everything(request, sent=sent, skipped=skipped)


@api_view(['GET'])
def cv_file(request, pk):
    c = Candidate.objects.filter(pk=pk).select_related('job').first()
    if not c or not c.file or request.user.pk not in (c.job.owner_id, c.applicant_id):
        raise Http404
    res = FileResponse(c.file.open('rb'), as_attachment=True, filename=c.file_name)
    res['Cache-Control'] = 'private, no-store'
    return res


# ---------- Publishers, plans, comments, contact ----------

class Invite(s.Serializer):
    name, email = s.CharField(max_length=120), s.EmailField()


@api_view(['POST'])
@permission_classes([kind('company')])
@throttle_classes([limit('mail')])
@transaction.atomic
def invite_publisher(request):
    must_be_verified(request.user)
    v = check(Invite, request.data)
    email = v['email'].lower()
    old = User.objects.filter(email=email).first()
    if old and not (old.kind == 'publisher' and old.added_by_id == request.user.pk and not old.is_active):
        raise Problem('That email already has an account.')
    p = old or User.objects.create_user(email, None, name=v['name'], kind='publisher', added_by=request.user)
    User.objects.filter(pk=p.pk).update(is_active=True, name=v['name'])
    p.refresh_from_db()
    url = link(p, 'reset', default_token_generator)
    mailer.write(email, f'{request.user.name} invited you to write on ResumEase', f'Hello {p.name},\n\n{request.user.name} added you as a publisher. Choose a password to start writing:\n\n{url}\n\nThe link works for two days.', 'Account', private=True)
    # Without a mail server the company passes the link on itself
    return everything(request, link=None if settings.MAIL_READY else url)


@api_view(['POST'])
@permission_classes([kind('company')])
def subscribe(request):
    plan, yearly = request.data.get('plan'), bool(request.data.get('yearly'))
    if plan not in plans.PLANS:
        raise Problem('Choose a plan.')
    with transaction.atomic():
        User.objects.filter(pk=request.user.pk).update(plan=plan)
        Subscription.objects.create(company=request.user, plan=plan, yearly=yearly and plan != 'trial')
    request.user.refresh_from_db()
    return everything(request)


class CommentIn(s.Serializer):
    blogId, parentId = s.UUIDField(), s.UUIDField(allow_null=True, required=False)
    name, email, text = s.CharField(max_length=80), s.EmailField(), s.CharField(max_length=3000)


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([limit('public')])
@transaction.atomic
def add_comment(request):
    v = check(CommentIn, request.data)
    blog = owned(Blog.objects.all(), v['blogId'], 'blog')
    parent = owned(Comment.objects.filter(blog=blog), v['parentId'], 'comment') if v.get('parentId') else None
    Comment.objects.create(blog=blog, parent=parent, name=v['name'], email=v['email'], text=v['text'])
    if parent and parent.email.lower() != v['email'].lower():
        mailer.write(parent.email, f'New reply on "{blog.title}"', f'Hello {parent.name},\n\n{v["name"]} replied to your comment:\n\n{v["text"]}\n\nRead it at {settings.SITE_URL}/#blog-{blog.pk}', 'Comment')
    return everything(request)


class ContactIn(s.Serializer):
    name, email, text = s.CharField(max_length=80), s.EmailField(), s.CharField(max_length=5000)


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([limit('public')])
@transaction.atomic
def contact(request):
    v = check(ContactIn, request.data)
    Message.objects.create(**v)
    mailer.write(settings.CONTACT_EMAIL, f'Contact form: {v["name"]}', f'From {v["name"]} ({v["email"]})\n\n{v["text"]}', 'Contact')
    return everything(request)


# ---------- Pages ----------

def blog_image(request, name):
    path = (Path(settings.MEDIA_ROOT) / 'blogs' / name).resolve()
    if path.parent != (Path(settings.MEDIA_ROOT) / 'blogs').resolve() or not path.is_file():
        raise Http404
    res = FileResponse(path.open('rb'), content_type=mimetypes.guess_type(name)[0] or 'image/jpeg')
    res['Cache-Control'] = 'public, max-age=31536000, immutable'
    return res


@ensure_csrf_cookie
def app(request):
    page = settings.FRONTEND / 'index.html'
    if not page.exists():
        return HttpResponse('The site is not built yet. Run "npm run build", or use "npm run dev" and open http://localhost:5173.', content_type='text/plain', status=503)
    return HttpResponse(page.read_bytes(), content_type='text/html; charset=utf-8', headers={'Cache-Control': 'no-cache'})


def health(request):
    User.objects.exists()
    return HttpResponse('ok', content_type='text/plain')
