"""Every email the site writes. Messages are saved first, then sent, so nothing is lost if the mail server is down."""
import logging
import threading

from django.conf import settings
from django.core.mail import EmailMessage
from django.db import close_old_connections, transaction
from django.db.models import F

from .models import Mail

log = logging.getLogger(__name__)
MAX_TRIES = 4


def write(to, subject, body, kind, owner=None, reader=None, private=False):
    m = Mail.objects.create(to=to, subject=' '.join(subject.split())[:200], body=body, kind=kind, owner=owner, reader=reader, private=private)
    transaction.on_commit(_kick)
    return m


def _kick():
    if not settings.MAIL_READY:
        return
    if settings.MAIL_IN_BACKGROUND:
        threading.Thread(target=_run, daemon=True).start()
    else:
        deliver()


def _run():
    close_old_connections()
    try:
        deliver()
    finally:
        close_old_connections()


def deliver():
    """Send what is waiting. Safe to run from several places at once: each message is claimed before it is sent."""
    sent = 0
    for m in Mail.objects.filter(status='waiting').order_by('created')[:200]:
        if not Mail.objects.filter(pk=m.pk, status='waiting').update(status='sending', tries=F('tries') + 1):
            continue
        try:
            EmailMessage(m.subject, m.body, settings.DEFAULT_FROM_EMAIL, [m.to]).send()
            Mail.objects.filter(pk=m.pk).update(status='sent', body='' if m.private else m.body)
            sent += 1
        except Exception as e:  # any mail server fault: keep the message and try again later
            log.warning('Email %s was not sent: %s', m.pk, e)
            Mail.objects.filter(pk=m.pk).update(status='failed' if m.tries + 1 >= MAX_TRIES else 'waiting')
    return sent


def long_date(d):
    return f'{d:%A} {d.day} {d:%B %Y}'


def interview(c, i, change=None):
    job, who = c.job, c.applicant.name if c.applicant else _name(c)
    open_ = {None: f'You have an interview for {job.title}.', 'moved': f'Your interview for {job.title} has a new time.'}[change]
    write(c.email, f'{"New time for your interview" if change else "Interview"}: {job.title}', f'Dear {who},\n\n{open_}\n\nDate: {long_date(i.date)}\nTime: {i.start:%H:%M} to {i.end:%H:%M}\n\nIf the time does not suit you, contact {job.owner.name} at {job.owner.email}.\n\n{job.owner.name}', 'Interview', job.owner, c.applicant)


def cancelled(c):
    write(c.email, f'Interview cancelled: {c.job.title}', f'Dear {c.applicant.name if c.applicant else _name(c)},\n\nYour interview for {c.job.title} has been cancelled. We are sorry for the change.\n\nFor questions, contact {c.job.owner.name} at {c.job.owner.email}.\n\n{c.job.owner.name}', 'Interview', c.job.owner, c.applicant)


def _name(c):
    from .engine import parse_resume
    return parse_resume(c.text)['name'] or 'Candidate'
