"""The scoring engine, in Python. It mirrors src/lib/engine.js rule for rule.

The browser uses the JavaScript one to draw highlights; the server uses this one to decide who is
shortlisted. core/tests/test_parity.py runs both over the same CVs and fails if they ever disagree.
"""
import json
import math
import re
from datetime import date
from functools import lru_cache
from pathlib import Path

SHARED = Path(__file__).resolve().parents[2] / 'shared'
SKILLS = json.loads((SHARED / 'skills.json').read_text(encoding='utf8'))
BY_NAME = {k.lower(): k for k in SKILLS}
DEFAULT_WEIGHTS = {'must': 32, 'nice': 8, 'experience': 30, 'education': 30}
DEFAULT_CUTOFF = 70
A, AI = re.ASCII, re.ASCII | re.IGNORECASE


def js_round(x):
    return math.floor(x + 0.5)


@lru_cache(maxsize=4096)
def patterns(label):
    key = BY_NAME.get(label.lower())
    out = []
    for a in SKILLS[key] if key else [label]:
        exact = a.startswith('=')
        body = re.escape(a[1:] if exact else a).replace('\\ ', '\\s+')
        out.append(re.compile(r'(?<![\w+#.-])' + body + r'(?![\w+#]|\.\w)', A if exact else AI))
    return out


HEADINGS = [(k, re.compile(p, AI)) for k, p in [
    ('experience', r'^((work|professional|relevant|employment|career|job|industry|internship|volunteer|teaching|clinical|previous|other) )*(experiences?|history|employment|internships?|career summary)( (and|&) (experience|history|internships?|employment))?\Z'),
    ('projects', r'^((selected|personal|key|academic|major|recent|notable|university|final year|freelance) )*(projects?|portfolio)( (work|experience))?\Z'),
    ('skills', r'^((technical|key|core|professional|relevant|it|computer|digital|soft|hard|additional|other|programming|areas of) )*(skills?|competenc(y|ies)|tools|technologies|expertise|proficienc(y|ies)|languages (and|&) (tools|frameworks|technologies)|tech stack|programming languages)( ?(and|&|\/) ?(abilities|tools|technologies|competencies|expertise|interests|skills|strengths))*( (summary|set))?\Z'),
    ('education', r'^((academic|educational|formal) )*(education|qualifications?|background|academics|studies|education details)( ?(and|&) ?(training|qualifications?|certifications?|certificates))?\Z'),
    ('certifications', r'^((professional|online|technical|relevant) )*(certifications?|certificates?|licen[cs]es?|training|trainings|courses?|coursework)( ?(and|&) ?(certifications?|certificates|licen[cs]es|training|courses|awards))*\Z'),
    ('summary', r'^((professional|career|personal|executive|my) )*(summary|profile|about( me)?|objectives?|overview|statement|bio)\Z'),
    ('other', r'^(languages?( known)?|interests|hobbies( (and|&) interests)?|references?|awards?( (and|&) (achievements|honou?rs))?|achievements|honou?rs|volunteering|publications|personal( (details|information|data))?|contact( (me|details|info|information))?|declaration|extracurricular activities|activities|strengths)\Z'),
]]
SHOWN = {'experience', 'projects', 'certifications'}


def heading_of(t):
    if 0 < len(t) < 48:
        for k, p in HEADINGS:
            if p.search(t):
                return k
    return None


INLINE = re.compile(r'^([A-Za-z&/ ]{3,40}?)\s*:\s*\S', A)
SPACED = re.compile(r'^(\S ){3,}\S\Z')


def read_lines(text):
    section, out = 'top', []
    for raw in text.split('\n'):
        clean = re.sub(r'^[-•*#=|_\s]+|[-:=|_\s]+\Z', '', raw.strip())
        if SPACED.search(clean):
            clean = clean.replace(' ', '')
        head = heading_of(clean)
        if head:
            section = head
            out.append({'text': raw, 'section': section, 'heading': True})
            continue
        m = INLINE.search(clean)
        h = heading_of(m.group(1)) if m else None
        if h and h != 'other':
            section = h
        out.append({'text': raw, 'section': section, 'heading': False})
    return out


MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
MON = r"(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)"
YEAR = r'(?:19|20)\d{2}'
DATE = (rf"(?:(?:\d{{1,2}}(?:st|nd|rd|th)?[ ,]+)?{MON}(?:[ .,-]+(?:\d{{1,2}}(?:st|nd|rd|th)?,[ ]*)?{YEAR}|[ .]*['’]\d{{2}})"
        rf"|{YEAR}[-/.](?:1[0-2]|0?[1-9])(?:[-/.]\d{{1,2}})?(?!\d)|(?:\d{{1,2}}[-/.])?\d{{1,2}}[-/.]{YEAR}|{YEAR})")
NOW = r'(?:present|current(?:ly)?|now|today|ongoing|till date|to date|date|continu(?:ing|ed))'
RANGE = re.compile(rf'(?<![\w/.-])({DATE})[ ]*(?:-|–|—|to|until|till|through|upto|up to)\s*({DATE}|{NOW})(?![\w/]|-\w)', AI)
OPEN = re.compile(rf'(?<![\w/.-])(?:since[ ]+({DATE})|({DATE})[ ]*(?:onwards?|-[ ]*\Z|–[ ]*\Z))(?![\w/])', AI)
LONE = re.compile(rf'(?<![\w/.-]){DATE}(?![\w/])', AI)
IS_NOW = re.compile(rf'^{NOW}\Z', AI)
D_MONTH = re.compile(rf"({MON})[ .,-]*(?:\d{{1,2}}(?:st|nd|rd|th)?,[ ]*)?(?:({YEAR})|['’](\d{{2}}))", AI)
D_ISO = re.compile(rf'^({YEAR})[-/.](\d{{1,2}})', A)
D_SLASH = re.compile(rf'^(?:(\d{{1,2}})[-/.])?(\d{{1,2}})[-/.]({YEAR})\Z', A)


def read_date(t):
    m = D_MONTH.search(t)
    if m:
        return (int(m[2]) if m[2] else 2000 + int(m[3])) * 12 + MONTHS.index(m[1].lower()[:3]), False
    m = D_ISO.search(t)
    if m:
        return int(m[1]) * 12 + int(m[2]) - 1, False
    m = D_SLASH.search(t)
    if m:
        mid = int(m[2])
        mon = int(m[1]) if mid > 12 and m[1] else mid
        return int(m[3]) * 12 + min(12, max(1, mon)) - 1, False
    return int(t[:4]) * 12, True


SCHOOL = re.compile(r'\b(universit(y|ies)|college|school|institute|academy|graduat(ed|ion)|matric(ulation)?|gpa|cgpa)\b', AI)
EDU = [
    (4, re.compile(r'\b(ph\.? ?d|d\.?phil|doctorate|doctor of (philosophy|science|education|business|medicine|engineering))\b', AI)),
    (3, re.compile(r"\b(master(?:['’]?s)?(?= (?:of|in|degree|program))|master['’]s|m\.? ?sc|mba|m\.? ?phil|m\.?s\.? (?:in|computer|degree|data|software|information)|mscs|m\.? ?tech|m\.? ?eng|m\.? ?com|m\.? ?ed|post ?graduate degree)\b", AI)),
    (2, re.compile(r"\b(bachelor(?:['’]?s)?|b\.? ?sc|bba|bscs|bsse|bsit|b\.?s\.? (?:in|computer|software|information|degree|\()|b\.? ?tech|b\.? ?eng|b\.? ?com|b\.? ?ed|mbbs|llb|b\.?a\.? (?:in|english|\(hons)|undergraduate degree|associate engineer degree)\b", AI)),
    (2, re.compile(r'\bBS(?:c)? [A-Z][a-z]+', A)),
    (1, re.compile(r"\b(diploma|associate(?:['’]s)? degree|intermediate|hnd|a[- ]levels?|dae|fsc|ics|higher secondary)\b", AI)),
]


def find_education(text):
    for level, p in EDU:
        if p.search(text):
            return level
    return 0


def _jobs(lines, as_of):
    now = as_of.year * 12 + as_of.month - 1
    titled = any(l['heading'] and l['section'] == 'experience' for l in lines)

    def use(l):
        if l['heading']:
            return False
        if titled:
            return l['section'] == 'experience'
        return l['section'] in ('top', 'summary', 'other', 'experience') and not SCHOOL.search(l['text']) and not find_education(l['text'])

    jobs, lone = [], 0

    def add(a, b):
        start, whole = read_date(a)
        if b and not IS_NOW.search(b):
            e, ewhole = read_date(b)
            to = e if ewhole else e + 1
            if ewhole and whole and e == start:
                to = start + 6
        else:
            to = now
        to = min(now, to)
        if to >= start:
            jobs.append((start, to))

    for i, l in enumerate(lines):
        if not use(l):
            continue
        nxt = lines[i + 1] if i + 1 < len(lines) else None
        t = l['text']
        if re.search(r'(?:-|–|—|\bto)\s*\Z', t, AI) and nxt and use(nxt):
            t = t + '\n' + nxt['text']
        hit = False
        for m in RANGE.finditer(t):
            if m.start() < len(l['text']):
                add(m[1], m[2])
                hit = True
        if not hit:
            for m in OPEN.finditer(l['text']):
                add(m[1] or m[2], None)
                hit = True
        if not hit and len(l['text'].strip()) < 60 and LONE.search(l['text']):
            lone += 1
    return sorted(jobs), lone


NOT_NAME = re.compile(r'^(curriculum vitae|resume|résumé|cv|bio ?data|personal (details|information|profile)|profile|contact|page \d+)\Z', re.I)
JOB_WORD = re.compile(r'\b(developer|engineer|designer|manager|analyst|officer|assistant|specialist|consultant|accountant|teacher|nurse|student|intern|executive|administrator|technician|writer|lead|director|full stack|front[- ]?end|software|web|sales|marketing)\b', AI)
L = r'[^\W\d_]'
NAME = re.compile(rf"^{L}(?:{L}|[.'’-])*( {L}(?:{L}|[.'’-])*){{1,4}}\Z")
NAME_LABEL = re.compile(r'^\s*(?:full |candidate )?name\s*[:\-–]\s*(.+)\Z', re.I)
NAME_VALUE = re.compile(rf"^{L}(?:{L}|[.'’ -]){{1,60}}\Z")


def _tidy(t):
    t = re.sub(r',? (ph\.?d|mba|m\.?sc|b\.?sc|md|cpa|pmp|esq|jr|sr|dds|dvm)\.?\Z', '', t, flags=re.I)
    t = re.sub(r'^(mr|mrs|ms|miss|dr|engr)\.? ', '', t, flags=re.I)
    return re.sub(r'\s+', ' ', t).strip()


ONE_WORD = re.compile(rf"^{L}(?:{L}|['’-]){{1,20}}\Z")


def _name_like(t):
    return bool(3 <= len(t) <= 48 and NAME.search(t) and not NOT_NAME.search(t) and not heading_of(t) and not JOB_WORD.search(t) and not SCHOOL.search(t))


def _name(lines):
    for l in lines[:40]:
        m = NAME_LABEL.search(l['text'])
        if m:
            t = _tidy(re.split(r'\s{3,}|\||,', m[1])[0].strip())
            if NAME_VALUE.search(t):
                return t
    top = [x for x in lines if x['text'].strip()][:2]
    if len(top) == 2 and not any(x['heading'] for x in top) and all(ONE_WORD.search(x['text'].strip()) for x in top):
        t = ' '.join(x['text'].strip() for x in top)
        if _name_like(t):
            return t
    body = [x for x in lines if x['text'].strip() and not x['heading']]
    at = next((i for i, l in enumerate(body) if re.search(r'@[\w-]+\.', l['text'], A)), -1)
    near = body[max(0, at - 4):at + 1][::-1] if at >= 0 else []
    for l in [x for x in body if x['section'] == 'top'][:8] + near:
        t = _tidy(re.sub(r'\s+', ' ', re.split(r'\s{3,}|\||•', l['text'])[0]).strip())
        if _name_like(t) and not find_education(t):
            return t
    return ''


EMAIL = re.compile(r'[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[A-Za-z]{2,}', A)


def parse_resume(text, as_of=None):
    as_of = as_of or date.today()
    lines = read_lines(text)
    jobs, lone = _jobs(lines, as_of)
    total, end = 0, -1
    for a, b in jobs:
        if b > end:
            total += b - max(a, end)
            end = b
    years, source = js_round(total / 12 * 10) / 10, 'dates'
    if not jobs:
        m = re.search(r'(\d{1,2})\s*\+?\s*(?:years|yrs)', text, AI)
        source = 'claim' if m else 'none'
        if m:
            years = int(m[1])
    name = _name(lines)
    has = any(l['section'] == 'education' for l in lines)
    levels = [find_education(l['text']) for l in lines if not l['heading'] and (
        l['section'] == 'education' if has else l['section'] in ('top', 'summary', 'certifications') and not (name and name in l['text']))]
    email = EMAIL.search(text)
    return {'name': name, 'email': email[0] if email else '', 'years': years, 'years_from': source,
            'education': max(levels, default=0), 'lone': lone, 'lines': lines}


NEGATED = re.compile(r'\b(no|not(?! only)|without|never|lack(ing)?|(want|hope|hoping|eager|keen|willing|plan|planning|looking|like) to learn)\b[^.;,]{0,30}\Z', AI)


def skill_status(lines, label):
    listed = False
    for l in lines:
        if l['heading']:
            continue
        for p in patterns(label):
            for m in p.finditer(l['text']):
                if NEGATED.search(l['text'][:m.start()]):
                    continue
                if l['section'] in SHOWN:
                    return 'shown'
                listed = True
    return 'listed' if listed else 'missing'


STRENGTH = {'shown': 1, 'listed': 0.6, 'missing': 0}


def score_resume(text, job, as_of=None):
    """job: criteria [{label, kind}], minYears, education, weights."""
    cv = parse_resume(text, as_of)
    w = {**DEFAULT_WEIGHTS, **(job.get('weights') or {})}
    statuses = {c['label']: skill_status(cv['lines'], c['label']) for c in job['criteria']}

    def avg(kind):
        s = [STRENGTH[statuses[c['label']]] for c in job['criteria'] if c['kind'] == kind]
        return sum(s) / len(s) if s else None

    years, need = job.get('minYears') or 0, job.get('education') or 0
    v = {'must': avg('must'), 'nice': avg('nice'),
         'experience': min(1, cv['years'] / years) if years > 0 else None,
         'education': (1 if cv['education'] >= need else 0.4 if cv['education'] == need - 1 else 0) if need > 0 else None}
    if v['nice'] is None:
        w['must'] += w['nice']
    if v['must'] is None:
        w['nice'] += 0 if v['nice'] is None else w['must']
    active = [k for k in v if v[k] is not None and w[k] > 0]
    total = sum(w[k] for k in active) or 1
    score = js_round(sum(v[k] * (w[k] / total) * 100 for k in active))
    return {'score': score, 'cv': cv, 'statuses': statuses,
            'missing': [c['label'] for c in job['criteria'] if c['kind'] == 'must' and statuses[c['label']] == 'missing']}


def parse_job(jd):
    kind, found = 'must', {}
    for raw in jd.split('\n'):
        l = raw.strip()
        nice = bool(re.search(r'\b(nice to have|nice-to-have|preferred|bonus|a plus|desirable|advantage|optional)\b', l, AI))
        if len(l) < 60 and not nice and re.search(r'(require|must|need|you have|qualification|responsib|what you)', l, AI):
            kind = 'must'
        if len(l) < 40 and nice:
            kind = 'nice'
        for s in SKILLS:
            if any(p.search(l) for p in patterns(s)):
                k = 'nice' if nice else kind
                if s not in found or k == 'must':
                    found[s] = k
    if 'React Native' in found and 'React' in found and not re.search(r'react(?![ -]native)', jd, AI):
        del found['React']
    m = re.search(r'(\d{1,2})\s*(?:\+|(?:-|–|to)\s*\d{1,2})?\s*(?:years|yrs)', jd, AI)
    return {'criteria': [{'id': k.lower(), 'label': k, 'kind': v} for k, v in found.items()],
            'minYears': int(m[1]) if m else 0, 'education': find_education(jd)}
