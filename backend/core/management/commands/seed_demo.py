import json
import re
import secrets
from datetime import date, datetime, timedelta

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from core.engine import SHARED, parse_resume
from core.models import Blog, Candidate, Category, Comment, Department, Employee, Job, Subscription, User


class Command(BaseCommand):
    help = 'Adds sample accounts, jobs, CVs and blogs to an empty database, and prints the password for them.'

    def add_arguments(self, parser):
        parser.add_argument('--password', help='Leave out to have one made for you.')

    @transaction.atomic
    def handle(self, password=None, **_):
        if User.objects.exists():
            raise CommandError('The database already has accounts. Sample data only goes into an empty one.')
        password = password or secrets.token_urlsafe(9)
        raw = (SHARED / 'demo.json').read_text(encoding='utf8')
        shift = timezone.localdate() - date.fromisoformat(json.loads(raw)['made'])
        d = json.loads(re.sub(r'20\d\d-\d\d-\d\d', lambda m: (date.fromisoformat(m[0]) + shift).isoformat(), raw))
        when = lambda t: timezone.make_aware(datetime.fromisoformat(t)) if t else None
        ids = {}
        for u in d['users']:
            x = User.objects.create_user(u['email'], password, name=u['name'], kind=u['kind'], plan=u.get('plan', 'trial'), verified=True, joined=when(u['joined']), is_staff=u['kind'] == 'admin', is_superuser=u['kind'] == 'admin')
            User.objects.filter(pk=x.pk).update(last_login=when(u['last']), resume=d['resume'] if u['id'] == 'u-applicant' else None)
            ids[u['id']] = x
        for u in d['users']:
            if u.get('addedBy'):
                User.objects.filter(pk=ids[u['id']].pk).update(added_by=ids[u['addedBy']])
        for r in d['roles']:
            ids[r['id']] = Job.objects.create(owner=ids[r['owner']], title=r['title'], team=r['team'], place=r['place'], type=r['type'], jd=r['jd'], deadline=r['deadline'], window=r['window'], criteria=r['criteria'], min_years=r['minYears'], education=r['education'], weights=r['weights'], cutoff=r['cutoff'])
        for c in d['candidates']:
            Candidate.objects.create(job=ids[c['roleId']], text=c['text'], file_name=c['file'], stage=c['stage'], email=parse_resume(c['text'])['email'], added_at=timezone.localdate() - timedelta(days=5))
        for c in d['categories']:
            ids[c['id']] = Category.objects.create(name=c['name'])
        for b in d['blogs']:
            ids[b['id']] = Blog.objects.create(by=ids[b['by']], category=ids[b['category']], title=b['title'], summary=b['summary'], body=b['body'], at=when(b['at']))
        for c in d['comments']:
            ids[c['id']] = Comment.objects.create(blog=ids[c['blogId']], parent=ids.get(c['parentId']), name=c['name'], email=c['email'], text=c['text'], at=when(c['at']))
        for x in d['departments']:
            ids[x['id']] = Department.objects.create(owner=ids[x['owner']], name=x['name'])
        for e in d['employees']:
            Employee.objects.create(department=ids[e['dept']], name=e['name'], email=e['email'], position=e['position'], salary=e['salary'])
        names = {u.name: u for u in ids.values() if isinstance(u, User)}
        for x in d['subscriptions']:
            Subscription.objects.create(company=names[x['company']], plan=x['plan'], yearly=x['yearly'], at=when(x['at']))
        self.stdout.write('Sample accounts, all with the password ' + password)
        for u in d['users'][:4]:
            self.stdout.write(f"  {u['kind']:<10} {u['email']}")
