import json

from .engine import SHARED
from .security import Problem

PLANS = {p['id']: p for p in json.loads((SHARED / 'plans.json').read_text(encoding='utf8'))}


def of(user):
    return PLANS.get(user.plan) or PLANS['trial']


def room_for_job(user):
    p = of(user)
    if p['roles'] is not None and user.jobs.count() >= p['roles']:
        raise Problem(f"The {p['name']} plan has room for {p['roles']} jobs. Delete one, or move to a bigger plan.")


def room_for_cvs(user, job, n):
    p = of(user)
    if p['cvs'] is not None and job.candidates.count() + n > p['cvs']:
        raise Problem(f"The {p['name']} plan holds {p['cvs']} CVs per job. Upgrade your plan to add more.")
