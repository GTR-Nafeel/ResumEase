"""Accuracy: 400 invented CVs with known answers, read by both engines."""
import json
import shutil
import subprocess
from datetime import date, datetime, time
from unittest import skipUnless

from django.test import SimpleTestCase

from core.engine import SHARED, js_round, parse_job, parse_resume, score_resume
from core.schedule import plan_interviews

CVS = json.loads((SHARED / 'test-cvs.json').read_text(encoding='utf8'))
AS_OF = date(2026, 12, 28)
LABELS = sorted({x for c in CVS for x in c['shown'] + c['listed'] + [c['not']]})
JOBS = [{'criteria': [{'label': l, 'kind': 'must' if (i + k) % 3 else 'nice'} for i, l in enumerate(LABELS)][k * 2:], 'minYears': k * 2, 'education': k, 'weights': w}
        for k, w in enumerate([{}, {'must': 50, 'nice': 0}, {'experience': 0}, {'must': 10, 'nice': 90}, {'education': 5}])]


class Accuracy(SimpleTestCase):
    def test_every_field(self):
        for i, c in enumerate(CVS):
            with self.subTest(cv=i, dates=c['style']):
                r = score_resume(c['text'], JOBS[0], AS_OF)
                cv, st = r['cv'], r['statuses']
                self.assertEqual((cv['name'], cv['email'], cv['education']), (c['name'], c['email'], c['education']))
                self.assertEqual(cv['years'], js_round(c['months'] / 12 * 10) / 10)
                self.assertEqual({l: st[l] for l in c['shown']}, dict.fromkeys(c['shown'], 'shown'))
                self.assertEqual({l: st[l] for l in c['listed'] if l not in c['shown']}, dict.fromkeys([l for l in c['listed'] if l not in c['shown']], 'listed'))
                self.assertEqual(st[c['not']], 'missing')

    @skipUnless(shutil.which('node'), 'Node is needed to run the browser engine')
    def test_browser_and_server_agree(self):
        demo = json.loads((SHARED / 'demo.json').read_text(encoding='utf8'))
        texts, posts = [c['text'] for c in CVS + demo['candidates']], [r['jd'] for r in demo['roles']]
        out = subprocess.run(['node', str(SHARED.parent / 'tools/engine_cli.mjs')], input=json.dumps({'texts': texts, 'jobs': JOBS, 'posts': posts, 'asOf': [2026, 12]}), capture_output=True, text=True, check=True, encoding='utf8')
        out = json.loads(out.stdout)
        for i, (t, js) in enumerate(zip(texts, out['cvs'])):
            r = score_resume(t, JOBS[i % len(JOBS)], AS_OF)
            cv = r['cv']
            self.assertEqual({'score': r['score'], 'name': cv['name'], 'email': cv['email'], 'years': cv['years'], 'from': cv['years_from'], 'education': cv['education'], 'lone': cv['lone'], 'statuses': r['statuses']}, js, f'CV {i}')
        for p, js in zip(posts, out['posts']):
            self.assertEqual(parse_job(p), js)

    def test_dates_that_look_alike(self):
        years = lambda t: parse_resume('A B\nExperience\n' + t, AS_OF)['years']
        self.assertEqual(years('Marketing 2019 - 2021'), 2)  # not March
        self.assertEqual(years('Jan 2020 -\nDec 2020'), 1)  # split over two lines
        self.assertEqual(years('Jan 2020 - Dec 2021\nJan 2021 - Dec 2022'), 3)  # overlap counts once
        self.assertEqual(years('Room 2019-2021-A'), 0)
        self.assertEqual(years('Since Dec 2024'), 2)


class Scheduler(SimpleTestCase):
    win = {'from': '2027-01-04', 'to': '2027-01-06', 'start': '10:00', 'end': '11:00', 'minutes': 30, 'perDay': 5}

    def plan(self, people, taken=(), now=datetime(2027, 1, 1), **win):
        slots, left = plan_interviews({**self.win, **win}, people, 'job', taken, now)
        return [f'{d.day} {a:%H:%M}' for _, d, a, _ in slots], left

    def test_slots(self):
        self.assertEqual(self.plan('abc'), (['4 10:00', '4 10:30', '5 10:00'], []))
        self.assertEqual(self.plan('abcd', perDay=1), (['4 10:00', '5 10:00', '6 10:00'], ['d']))
        self.assertEqual(self.plan('a', [('other', date(2027, 1, 4), time(10, 15), time(10, 45))])[0], ['5 10:00'])
        self.assertEqual(self.plan('a', now=datetime(2027, 1, 5, 10, 10))[0], ['5 10:30'])
