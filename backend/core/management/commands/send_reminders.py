import io
from datetime import timedelta

from django.conf import settings
from django.core.mail import EmailMessage
from django.core.management.base import BaseCommand
from django.utils import timezone
from openpyxl import Workbook

from core import mailer
from core.changes import final_score
from core.models import Interview, Job


def sheet(job):
    wb = Workbook()
    ws = wb.active
    ws.title = 'Candidates'
    ws.append(['Candidate', 'Score', 'Stage', 'Email', 'Interview date', 'Start', 'End'])
    rows = []
    for c in job.candidates.select_related('job'):
        i = Interview.objects.filter(candidate=c).first()
        rows.append([mailer._name(c), final_score(c), c.get_stage_display(), c.email, i and i.date, i and i.start, i and i.end])
    for r in sorted(rows, key=lambda r: -r[1]):
        ws.append([("'" + v if isinstance(v, str) and v[:1] in '=+-@' else v) for v in r])
    out = io.BytesIO()
    wb.save(out)
    return out.getvalue()


class Command(BaseCommand):
    help = 'Reminds people of interviews tomorrow, and sends companies an Excel list for each job that closed yesterday. Run it once a day.'

    def handle(self, **_):
        today, people, jobs = timezone.localdate(), 0, 0
        for i in Interview.objects.filter(date=today + timedelta(days=1), reminded=False, candidate__deleted_at=None, candidate__job__deleted_at=None).select_related('candidate__job__owner', 'candidate__applicant'):
            c = i.candidate
            if c.email and c.email_checked:
                mailer.write(c.email, f'Tomorrow: interview for {c.job.title}', f'Dear {c.applicant.name if c.applicant else mailer._name(c)},\n\nA reminder that your interview for {c.job.title} is tomorrow, {i.start:%H:%M} to {i.end:%H:%M}.\n\n{c.job.owner.name}', 'Reminder', c.job.owner, c.applicant)
                people += 1
            Interview.objects.filter(pk=i.pk).update(reminded=True)
        if settings.MAIL_READY:
            for job in Job.objects.filter(deadline=today - timedelta(days=1), owner__is_active=True).select_related('owner'):
                msg = EmailMessage(f'{job.title} has closed', f'Hi {job.owner.name},\n\n{job.title} closed yesterday with {job.candidates.count()} CVs. The list is attached.\n\nResumEase', settings.DEFAULT_FROM_EMAIL, [job.owner.email])
                msg.attach('candidates.xlsx', sheet(job), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
                msg.send()
                jobs += 1
        self.stdout.write(f'{people} interview reminders, {jobs} closed jobs')
