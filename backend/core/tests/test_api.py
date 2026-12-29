import json
import re
import tempfile
import uuid
from datetime import timedelta

from django.core import mail
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import Client, TestCase, override_settings
from django.utils import timezone

from core.models import Attendance, Blog, Candidate, Category, Decision, Interview, Job, Mail, User

TMP = tempfile.mkdtemp()
PW = 'Quiet-harbour-41'


def cv(name='Hira Siddiqui', email='hira@example.com', skills='React'):
    return f'{name}\n{email}\n\nExperience\nDeveloper, Northline\nJan 2019 - Dec 2023\n- Built things in {skills}\n\nEducation\nBSc Computer Science, City University'


def day(n):
    return (timezone.localdate() + timedelta(days=n)).isoformat()


def job(**over):
    return {'title': 'Developer', 'team': '', 'place': '', 'type': 'Onsite', 'jd': 'React', 'deadline': day(5), 'criteria': [{'id': 'react', 'label': 'React', 'kind': 'must'}], 'minYears': 2, 'education': 2,
            'weights': {'must': 32, 'nice': 8, 'experience': 30, 'education': 30}, 'cutoff': 70, 'autoSchedule': True, 'window': {'from': day(7), 'to': day(8), 'start': '10:00', 'end': '11:00', 'minutes': 30, 'perDay': 2}, **over}


@override_settings(MEDIA_ROOT=TMP, SITE_URL='http://testserver')
class Api(TestCase):
    def setUp(self):
        cache.clear()
        self.co, self.other = (User.objects.create_user(e, PW, name=n, kind='company', plan='standard', verified=True) for e, n in (('co@example.com', 'Northline'), ('other@example.com', 'Rival')))
        self.ann = User.objects.create_user('ann@example.com', PW, name='Ann Lee', kind='applicant', verified=True)
        self.jid = str(uuid.uuid4())
        self.save(self.co, ('roles', self.jid, job()))

    def as_(self, user):
        c = Client()
        c.force_login(user)
        return c

    def post(self, user, url, data=None, code=200, method='post'):
        c = self.as_(user) if user else Client()
        r = getattr(c, method)(f'/api/{url}', json.dumps(data or {}), content_type='application/json')
        self.assertEqual(r.status_code, code, r.content[:300])
        return r.json()

    def save(self, user, *ops, code=200):
        return self.post(user, 'changes/', {'ops': [{'c': o[0], 'id': o[1], 'op': 'put' if len(o) > 2 else 'del', 'v': o[2] if len(o) > 2 else None} for o in ops], 'fresh': True}, code)

    def add(self, user, text, code=200, jid=None):
        r = self.as_(user).post(f'/api/jobs/{jid or self.jid}/cvs/', {'text': text})
        self.assertEqual(r.status_code, code, r.content[:300])
        return r.json().get('candidate') or r.json()

    def state(self, user):
        return (self.as_(user) if user else Client()).get('/api/me/').json()['state']

    # ----- accounts

    def test_sign_up_in_and_out(self):
        c = Client()
        go = lambda url, **d: c.post(f'/api/{url}/', json.dumps(d), content_type='application/json')
        self.assertEqual(go('sign-up', name='Zed', email='Zed@Example.com', password='12345678', kind='applicant').status_code, 400)
        self.assertEqual(go('sign-up', name='Zed', email='zed@example.com', password=PW, kind='admin').status_code, 400)
        r = go('sign-up', name='Zed', email='Zed@Example.com', password=PW, kind='applicant')
        self.assertEqual(r.json()['state']['users'][0]['email'], 'zed@example.com')
        self.assertEqual(go('sign-up', name='Zed', email='zed@example.com', password=PW, kind='applicant').status_code, 400)
        go('sign-out')
        self.assertIsNone(c.get('/api/me/').json()['state']['me'])
        self.assertEqual(go('sign-in', email='zed@example.com', password='wrong').json()['error'], 'The email or password is wrong.')
        self.assertEqual(go('sign-in', email='nobody@example.com', password='wrong').json()['error'], 'The email or password is wrong.')
        self.assertIsNotNone(go('sign-in', email=' ZED@example.com', password=PW).json()['state']['me'])

    def test_password_guessing_is_slowed(self):
        codes = [Client().post('/api/sign-in/', json.dumps({'email': 'ann@example.com', 'password': f'x{i}'}), content_type='application/json').status_code for i in range(12)]
        self.assertEqual(codes[-1], 429)

    def test_csrf_is_needed_even_to_sign_in(self):
        c = Client(enforce_csrf_checks=True)
        self.assertEqual(c.post('/api/sign-in/', json.dumps({'email': 'ann@example.com', 'password': PW}), content_type='application/json').status_code, 403)
        c.get('/api/me/')
        self.assertEqual(c.post('/api/sign-in/', json.dumps({'email': 'ann@example.com', 'password': PW}), content_type='application/json', headers={'X-CSRFToken': c.cookies['csrftoken'].value}).status_code, 200)

    def test_password_reset_link_works_once(self):
        with self.captureOnCommitCallbacks(execute=True):
            self.assertEqual(self.post(None, 'forgot/', {'email': 'nobody@example.com'}), self.post(None, 'forgot/', {'email': 'ann@example.com'}))
        self.assertEqual(len(mail.outbox), 1)
        uid, token = re.search(r'#reset-([^-\s]+)-(\S+)', mail.outbox[0].body).groups()
        self.assertEqual(Mail.objects.get(to='ann@example.com').body, '')  # the link is not kept
        self.post(None, 'reset/', {'uid': uid, 'token': token, 'password': 'short'}, 400)
        self.post(None, 'reset/', {'uid': uid, 'token': token, 'password': 'New-harbour-99'})
        self.post(None, 'reset/', {'uid': uid, 'token': token, 'password': 'New-harbour-98'}, 400)
        self.ann.refresh_from_db()
        self.assertTrue(self.ann.check_password('New-harbour-99'))

    def test_unverified_accounts_cannot_send_mail(self):
        User.objects.filter(pk=self.co.pk).update(verified=False)
        c = self.add(self.co, cv())
        self.assertIn('Confirm your email', self.post(self.co, f'jobs/{self.jid}/schedule/', {'candidates': [c['id']]}, 400)['error'])

    def test_delete_account(self):
        self.apply()
        self.post(self.ann, 'account/', {'password': 'wrong'}, 400, 'delete')
        self.post(self.ann, 'account/', {'password': PW}, 200, 'delete')
        self.assertFalse(User.objects.filter(email='ann@example.com').exists())
        self.assertFalse(Candidate.everything.exists())

    # ----- who can see and change what

    def test_companies_cannot_touch_each_other(self):
        c = self.add(self.co, cv())
        self.assertEqual(self.state(self.other)['candidates'], [])
        self.add(self.other, cv(), 400)
        self.post(self.other, f'jobs/{self.jid}/schedule/', {'candidates': [c['id']]}, 400)
        self.post(self.other, f'jobs/{self.jid}/results/', {'candidates': [c['id']]}, 400)
        for op in (('candidates', c['id'], {**c, 'stage': 'rejected'}), ('roles', self.jid, job(title='Stolen')), ('interviews', str(uuid.uuid4()), {'candidateId': c['id'], 'date': day(7), 'start': '10:00', 'end': '10:30'})):
            self.save(self.other, op, code=400)
        self.save(self.other, ('candidates', c['id']))
        self.save(self.other, ('roles', self.jid))
        self.assertEqual(Job.objects.get().title, 'Developer')
        self.assertEqual(Candidate.objects.get().stage, 'new')

    def test_other_kinds_are_kept_out(self):
        for user in (self.ann, User.objects.create_user('p@example.com', PW, name='P', kind='publisher')):
            self.save(user, ('roles', str(uuid.uuid4()), job()), code=400)
            self.assertEqual(self.as_(user).post(f'/api/jobs/{self.jid}/cvs/', {'text': cv()}).status_code, 403)
            self.post(user, 'subscribe/', {'plan': 'premium'}, 403)
        for url in ('changes/', 'account/', 'publishers/'):
            self.assertIn(Client().post(f'/api/{url}', '{}', content_type='application/json').status_code, (401, 403))

    def test_public_page_shows_nothing_private(self):
        self.add(self.co, cv())
        text = json.dumps(self.state(None))
        for secret in ('hira@example.com', 'co@example.com', 'ann@example.com', 'perDay'):
            self.assertNotIn(secret, text)

    def test_cv_files_are_private(self):
        r = self.as_(self.co).post(f'/api/jobs/{self.jid}/cvs/', {'file': SimpleUploadedFile('my cv.txt', cv().encode())}).json()['candidate']
        url = f"/api/cvs/{r['id']}/file/"
        got = self.as_(self.co).get(url)
        self.assertEqual(b''.join(got.streaming_content), cv().encode())
        self.assertIn('attachment', got['Content-Disposition'])
        self.assertEqual(self.as_(self.other).get(url).status_code, 404)
        self.assertEqual(self.as_(self.ann).get(url).status_code, 404)
        self.assertIn(Client().get(url).status_code, (401, 403))
        self.assertEqual(Client().get('/files/blogs/..%2F..%2Fdb.sqlite3').status_code, 404)

    # ----- applying

    def apply(self, code=200, **d):
        r = self.as_(self.ann).post(f'/api/jobs/{self.jid}/apply/', {'text': cv('Ann Lee', 'different@example.com'), **d})
        self.assertEqual(r.status_code, code, r.content[:300])
        return r.json()

    def test_apply_shortlist_interview_and_email(self):
        with self.captureOnCommitCallbacks(execute=True):
            self.apply()
        i = Interview.objects.get()
        self.assertEqual((i.date.isoformat(), f'{i.start:%H:%M}'), (day(7), '10:00'))
        self.assertEqual({m.to[0] for m in mail.outbox}, {'ann@example.com'})  # the account, not the address typed on the CV
        self.assertEqual(len(mail.outbox), 2)
        mine = self.state(self.ann)
        self.assertEqual((len(mine['candidates']), len(mine['interviews']), len(mine['outbox'])), (1, 1, 2))
        self.assertNotIn('email', mine['candidates'][0])
        self.apply(400)  # once per job

    def test_applicant_never_sees_notes(self):
        self.apply()
        c = Candidate.objects.get()
        self.save(self.co, ('candidates', str(c.id), {'stage': 'review', 'notes': 'Too quiet?', 'override': {'score': 40, 'reason': 'Private reason'}}))
        text = json.dumps(self.state(self.ann))
        self.assertNotIn('Too quiet', text)
        self.assertNotIn('Private reason', text)

    def test_closed_job(self):
        self.save(self.co, ('roles', self.jid, job(deadline=day(-1))))
        self.apply(400)

    # ----- hiring

    def test_duplicates_limits_and_undo(self):
        c = self.add(self.co, cv())
        self.assertIn('Already added', self.add(self.co, cv(), 400)['error'])
        self.save(self.co, ('candidates', c['id']))
        self.assertEqual(self.state(self.co)['candidates'], [])
        self.save(self.co, ('candidates', c['id'], c))
        self.assertEqual(self.state(self.co)['candidates'][0]['text'], c['text'])
        User.objects.filter(pk=self.co.pk).update(plan='trial')
        for n in range(24):
            self.add(self.co, cv(email=f'a{n}@example.com', name=f'Person {"abcdefghijklmnopqrstuvwxyz"[n]}'))
        self.assertIn('holds 25', self.add(self.co, cv(email='z@example.com'), 400)['error'])

    def test_deleting_a_job_can_be_undone_with_its_cvs(self):
        c = self.add(self.co, cv())
        self.save(self.co, ('roles', self.jid), ('candidates', c['id']))
        self.assertEqual(self.state(None)['roles'], [])
        self.save(self.co, ('candidates', c['id'], c), ('roles', self.jid, job()))
        self.assertEqual(len(self.state(self.co)['candidates']), 1)

    def test_schedule_move_cancel(self):
        ids = [self.add(self.co, cv(email=f'{n}@example.com', name=f'Person {n}'))['id'] for n in 'abcde']
        with self.captureOnCommitCallbacks(execute=True):
            r = self.post(self.co, f'jobs/{self.jid}/schedule/', {'candidates': ids})
        self.assertEqual((r['booked'], r['left']), (4, 1))
        self.assertEqual(len({(i.date, i.start) for i in Interview.objects.all()}), 4)
        self.assertEqual(len(mail.outbox), 4)
        a, b = Interview.objects.order_by('date', 'start')[:2]
        move = lambda t: {'candidateId': str(a.candidate_id), 'date': a.date.isoformat(), 'start': t, 'end': t[:3] + '45'}
        self.assertIn('booked at that time', self.save(self.co, ('interviews', str(a.id), move('10:30')), code=400)['error'])
        with self.captureOnCommitCallbacks(execute=True):
            self.save(self.co, ('interviews', str(a.id), move('15:00')))
            self.save(self.co, ('interviews', str(b.id)))
        self.assertIn('New time', mail.outbox[4].subject)
        self.assertIn('cancelled', mail.outbox[5].subject)

    def test_nothing_is_saved_if_one_part_fails(self):
        c = self.add(self.co, cv())
        self.save(self.co, ('candidates', c['id'], {**c, 'notes': 'kept?'}), ('roles', self.jid, job(cutoff=500)), code=400)
        self.assertEqual(Candidate.objects.get().notes, '')

    def test_photo_cvs_wait_for_a_person_to_check_the_address(self):
        c = self.add(self.co, cv())
        Candidate.objects.update(scanned=True, email_checked=False)
        with self.captureOnCommitCallbacks(execute=True):
            self.assertEqual(self.post(self.co, f'jobs/{self.jid}/schedule/', {'candidates': [c['id']]})['quiet'], 1)
        self.assertEqual(mail.outbox, [])
        self.save(self.co, ('candidates', c['id'], {**c, 'email': 'right@example.com', 'emailChecked': True}))
        with self.captureOnCommitCallbacks(execute=True):
            self.post(self.co, f'jobs/{self.jid}/results/', {'candidates': [c['id']]})
        self.assertEqual(mail.outbox[0].to, ['right@example.com'])

    def test_decision_log_cannot_be_rewritten(self):
        c, lid = self.add(self.co, cv()), str(uuid.uuid4())
        entry = {'roleId': self.jid, 'cid': c['id'], 'what': 'Moved', 'score': 90}
        self.save(self.co, ('log', lid, entry))
        self.save(self.co, ('log', lid, {**entry, 'what': 'Changed'}), ('log', lid))
        d = Decision.objects.get()
        self.assertEqual((d.what, d.who), ('Moved', 'Hira Siddiqui'))

    # ----- people, blogs, admin

    def test_staff_and_attendance(self):
        d, e = str(uuid.uuid4()), str(uuid.uuid4())
        staff = {'dept': d, 'name': 'Kamran', 'email': 'k@example.com', 'position': 'Engineer', 'salary': 1000}
        self.save(self.co, ('employees', e, staff), ('departments', d, {'name': 'IT'}))
        self.save(self.co, ('employees', str(uuid.uuid4()), staff), code=400)
        today = timezone.localdate().isoformat()
        self.save(self.co, ('attendance', f'{today}:{e}', 'present'))
        self.save(self.co, ('attendance', f'{today}:{e}', 'leave'))
        self.assertEqual(Attendance.objects.get().status, 'leave')
        self.save(self.co, ('attendance', f'{day(1)}:{e}', 'present'), code=400)
        self.save(self.other, ('attendance', f'{today}:{e}', 'absent'), code=400)

    def test_publisher_invite_and_blog(self):
        with self.captureOnCommitCallbacks(execute=True):
            self.post(self.co, 'publishers/', {'name': 'Omar', 'email': 'omar@example.com'})
        self.assertIn('#reset-', mail.outbox[0].body)
        omar, other = User.objects.get(email='omar@example.com'), User.objects.create_user('p2@example.com', PW, name='P2', kind='publisher')
        self.assertFalse(omar.has_usable_password())
        cat, b = str(uuid.uuid4()), str(uuid.uuid4())
        post = {'title': 'T', 'summary': 'S', 'body': 'B', 'category': cat, 'image': 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='}
        self.save(omar, ('blogs', b, post), ('categories', cat, {'name': 'Tips'}))
        url = self.state(None)['blogs'][0]['image']
        self.assertEqual(Client().get(url)['Content-Type'], 'image/jpeg')
        self.save(other, ('blogs', b, post), code=400)
        self.save(other, ('blogs', b))
        self.assertEqual(Blog.objects.count(), 1)
        self.save(omar, ('categories', cat), code=400)
        self.assertEqual(Category.objects.count(), 1)
        self.save(omar, ('blogs', b, {**post, 'image': 'data:image/svg+xml;base64,PHN2Zz4='}))
        self.assertEqual(self.state(None)['blogs'][0]['image'], url)

        with self.captureOnCommitCallbacks(execute=True):
            first = self.post(None, 'comments/', {'blogId': b, 'name': 'Leena', 'email': 'leena@example.com', 'text': 'Nice'})['state']['comments'][0]
            self.post(None, 'comments/', {'blogId': b, 'parentId': first['id'], 'name': 'Omar', 'email': 'omar@example.com', 'text': 'Thanks'})
        self.assertEqual(mail.outbox[-1].to, ['leena@example.com'])
        self.assertNotIn('leena@example.com', json.dumps(self.state(omar)))

    def test_admin_closes_an_account(self):
        admin = User.objects.create_superuser('root@example.com', PW)
        c = self.as_(self.co)
        self.save(admin, ('users', str(self.co.pk)))
        self.assertIsNone(c.get('/api/me/').json()['state']['me'])
        self.assertEqual(self.state(None)['roles'], [])
        self.save(admin, ('users', str(admin.pk)))
        self.assertTrue(User.objects.get(pk=admin.pk).is_active)

    def test_daily_commands(self):
        self.apply()
        Interview.objects.update(date=timezone.localdate() + timedelta(days=1))
        Job.objects.update(deadline=timezone.localdate() - timedelta(days=1))
        with self.captureOnCommitCallbacks(execute=True):
            call_command('send_reminders', verbosity=0)
        self.assertEqual([len(m.attachments) for m in mail.outbox if 'closed' in m.subject], [1])
        self.assertEqual(sum('Tomorrow' in m.subject for m in mail.outbox), 1)
        Candidate.everything.update(deleted_at=timezone.now() - timedelta(days=31))
        call_command('tidy')
        self.assertFalse(Candidate.everything.exists())
