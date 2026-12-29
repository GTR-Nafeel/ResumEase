"""What each kind of account may see, in the shape the React app uses."""
from django.conf import settings
from django.db.models import Count

from .models import Attendance, Blog, Candidate, Category, Comment, Decision, Department, Employee, Interview, Job, Mail, Message, Subscription, User


def job(j, full=False):
    out = {'id': str(j.id), 'owner': str(j.owner_id), 'postedBy': j.owner.name, 'title': j.title, 'team': j.team, 'place': j.place, 'type': j.type, 'jd': j.jd,
           'deadline': j.deadline.isoformat(), 'criteria': j.criteria, 'minYears': j.min_years, 'education': j.education, 'weights': j.weights, 'cutoff': j.cutoff,
           'window': j.window, 'autoSchedule': j.auto_schedule}
    if not full:  # the public sees when interviews happen, not how many are held
        out['window'] = {k: j.window[k] for k in ('from', 'to')}
    return out


def candidate(c, own=False):
    """`own` is the applicant looking at their own application, without the company's notes."""
    out = {'id': str(c.id), 'roleId': str(c.job_id), 'applicantId': str(c.applicant_id) if c.applicant_id else None, 'text': c.text, 'file': c.file_name, 'stage': c.stage,
           'addedAt': c.added_at.isoformat(), 'scanned': c.scanned, 'hasFile': bool(c.file)}
    if own:
        return {**out, 'notes': '', 'override': {'score': c.override['score']} if c.override else None}
    return {**out, 'notes': c.notes, 'override': c.override, 'email': c.email, 'emailChecked': c.email_checked}


def interview(i):
    return {'id': str(i.id), 'candidateId': str(i.candidate_id), 'roleId': str(i.candidate.job_id), 'date': i.date.isoformat(), 'start': f'{i.start:%H:%M}', 'end': f'{i.end:%H:%M}'}


def mail(m):
    return {'id': str(m.id), 'at': m.created.isoformat(), 'to': m.to, 'subject': m.subject, 'body': m.body, 'kind': m.kind, 'owner': str(m.owner_id) if m.owner_id else None,
            'status': m.status if settings.MAIL_READY else 'off'}


def person(u, private=False):
    out = {'id': str(u.id), 'name': u.name, 'kind': u.kind}
    if private:
        out.update(email=u.email, joined=u.joined.isoformat(), last=u.last_login.isoformat() if u.last_login else None, plan=u.plan, addedBy=str(u.added_by_id) if u.added_by_id else None, verified=u.verified)
    return out


def blog(b):
    return {'id': str(b.id), 'by': str(b.by_id) if b.by_id else None, 'category': str(b.category_id) if b.category_id else '', 'title': b.title, 'summary': b.summary, 'body': b.body,
            'image': f'/files/{b.image.name}' if b.image else '', 'at': b.at.isoformat()}


def comment(c):  # email addresses are never sent out
    return {'id': str(c.id), 'blogId': str(c.blog_id), 'parentId': str(c.parent_id) if c.parent_id else None, 'name': c.name, 'text': c.text, 'at': c.at.isoformat()}


def for_user(u):
    signed = u.is_authenticated
    jobs = Job.objects.select_related('owner').filter(owner__is_active=True).order_by('created')
    blogs = list(Blog.objects.order_by('at'))
    writers = {b.by_id for b in blogs if b.by_id}
    people = {x.id: person(x) for x in User.objects.filter(id__in=writers)}
    out = {
        'server': True, 'mail': settings.MAIL_READY, 'me': str(u.id) if signed else None,
        'roles': [job(j, signed and j.owner_id == u.id) for j in jobs], 'categories': [{'id': str(c.id), 'name': c.name} for c in Category.objects.order_by('name')],
        'blogs': [blog(b) for b in blogs], 'comments': [comment(c) for c in Comment.objects.filter(blog__deleted_at=None).order_by('at')],
        'candidates': [], 'interviews': [], 'outbox': [], 'log': [], 'departments': [], 'employees': [], 'attendance': {}, 'subscriptions': [], 'messages': [],
    }
    if signed:
        people[u.id] = person(u, True)
    if signed and u.kind == 'company':
        mine = Candidate.objects.filter(job__owner=u, job__deleted_at=None)
        out['candidates'] = [candidate(c) for c in mine.order_by('created')]
        out['interviews'] = [interview(i) for i in Interview.objects.filter(candidate__in=mine).select_related('candidate')]
        out['outbox'] = [mail(m) for m in Mail.objects.filter(owner=u, private=False).order_by('-created')[:300]]
        out['log'] = [{'id': str(d.id), 'at': d.at.isoformat(), 'roleId': str(d.job_id), 'cid': str(d.candidate_id) if d.candidate_id else None, 'who': d.who, 'what': d.what, 'score': d.score}
                      for d in Decision.objects.filter(job__owner=u, job__deleted_at=None).order_by('-at')[:500]]
        out['departments'] = [{'id': str(d.id), 'owner': str(u.id), 'name': d.name} for d in Department.objects.filter(owner=u).order_by('created')]
        staff = Employee.objects.filter(department__owner=u, department__deleted_at=None)
        out['employees'] = [{'id': str(e.id), 'dept': str(e.department_id), 'name': e.name, 'email': e.email, 'position': e.position, 'salary': float(e.salary)} for e in staff.order_by('created')]
        for a in Attendance.objects.filter(employee__in=staff):
            out['attendance'].setdefault(a.date.isoformat(), {})[str(a.employee_id)] = a.status
        for x in User.objects.filter(added_by=u, is_active=True):
            people[x.id] = person(x, True)
    elif signed and u.kind == 'applicant':
        mine = Candidate.objects.filter(applicant=u, job__deleted_at=None)
        out['candidates'] = [candidate(c, True) for c in mine.order_by('created')]
        out['interviews'] = [interview(i) for i in Interview.objects.filter(candidate__in=mine).select_related('candidate')]
        out['outbox'] = [{**mail(m), 'to': u.email} for m in Mail.objects.filter(reader=u, private=False).order_by('-created')[:100]]
        if u.resume:
            out['resume'] = u.resume
    elif signed and u.kind == 'admin':
        people = {x.id: person(x, True) for x in User.objects.filter(is_active=True)}
        out['subscriptions'] = [{'id': str(s.id), 'company': s.company.name, 'plan': s.plan, 'yearly': s.yearly, 'at': s.at.isoformat()} for s in Subscription.objects.select_related('company').order_by('-at')[:500]]
        out['messages'] = [{'id': str(m.id), 'name': m.name, 'email': m.email, 'text': m.text, 'at': m.at.isoformat()} for m in Message.objects.order_by('-at')[:500]]
        out['stats'] = {'applications': Candidate.objects.aggregate(n=Count('id'))['n']}
    out['users'] = list(people.values())
    return out
