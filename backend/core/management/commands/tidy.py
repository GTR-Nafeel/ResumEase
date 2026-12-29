from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from core.mailer import deliver
from core.models import Blog, Candidate, Department, Employee, Job, Mail


class Command(BaseCommand):
    help = 'Removes records deleted over 30 days ago, with their files, and sends mail that is still waiting. Run it daily.'

    def handle(self, **_):
        old = timezone.now() - timedelta(days=30)
        n = 0
        for c in Candidate.everything.filter(deleted_at__lt=old) | Candidate.everything.filter(job__deleted_at__lt=old):
            c.file.delete(save=False)
            c.delete()
            n += 1
        for model in (Job, Employee, Department, Blog):
            for row in model.everything.filter(deleted_at__lt=old):
                if model is Blog and row.image:
                    row.image.delete(save=False)
                row.delete()
                n += 1
        # A message stuck half way means the server stopped while sending it
        Mail.objects.filter(status='sending', created__lt=timezone.now() - timedelta(hours=1)).update(status='waiting')
        self.stdout.write(f'{n} old records removed, {deliver()} emails sent')
