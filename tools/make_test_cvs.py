"""Writes shared/test-cvs.json: invented CVs in many styles, each with the right answers.

Both engines are tested against these. Run it again only if you add new styles.
"""
import json
import random
from datetime import date
from pathlib import Path

R = random.Random(7)
FIRST = 'Hira Daniel Mei Bilal Sofia Tom Ayesha Usman Grace Ali Noor Chen José Zoë Anaïs Omar Priya Lars Fatima Marcus Leena Björn Aoife Kwame'.split()
LAST = ["Siddiqui", "Okafor", "Tan", "Ahmed", "Marín", "Whitfield", "Noor", "Ghani", "Mwangi", "Raza", "O'Brien", "Al-Farsi", "van Dijk", "Müller", "Khan", "de Souza", "Baker", "Haddad"]
TITLES = ['Frontend Developer', 'Marketing Manager', 'Accountant', 'IT Support Officer', 'Sales Executive', 'HR Officer', 'Data Analyst', 'Teacher', 'Marketing Assistant', 'Junior Designer']
FIRMS = ['Northline Ltd', 'Papertrail Studio', 'Harbour Foods', 'March & May Partners', 'Verdant Energy', 'Kite and Co', 'Studio 1990', 'Crescent Textiles']
MON = 'January February March April May June July August September October November December'.split()
STYLES = {
    'long': lambda y, m: f'{MON[m-1]} {y}', 'short': lambda y, m: f'{MON[m-1][:3]} {y}', 'dot': lambda y, m: f'{MON[m-1][:3]}. {y}',
    'comma': lambda y, m: f'{MON[m-1]}, {y}', 'apos': lambda y, m: f"{MON[m-1][:3]} '{y % 100:02d}", 'slash': lambda y, m: f'{m:02d}/{y}', 'slash1': lambda y, m: f'{m}/{y}',
    'dmy': lambda y, m: f'15/{m:02d}/{y}', 'iso': lambda y, m: f'{y}-{m:02d}', 'isod': lambda y, m: f'{y}-{m:02d}-15', 'dmony': lambda y, m: f'15 {MON[m-1][:3]} {y}', 'mdy': lambda y, m: f'{MON[m-1]} 15, {y}',
    'caps': lambda y, m: f'{MON[m-1][:3].upper()} {y}', 'dash': lambda y, m: f'{MON[m-1][:3]}-{y}', 'year': lambda y, m: str(y),
}
SEPS = [' - ', ' – ', ' — ', '-', '–', ' to ', ' until ']
NOW = ['Present', 'present', 'Current', 'Now', 'Till date', 'to date', 'Ongoing', 'PRESENT']
HEAD = {'exp': ['Experience', 'WORK EXPERIENCE', 'Professional Experience:', 'Employment History', 'Work History', 'Career History', 'E X P E R I E N C E', '• Experience', 'Work Experience & Internships', 'Relevant Experience'],
        'edu': ['Education', 'EDUCATION', 'Academic Background', 'Qualifications', 'Education & Training', 'Education and Qualifications:', 'Academic Qualifications'],
        'skills': ['Skills', 'TECHNICAL SKILLS', 'Key Skills:', 'Core Competencies', 'Skills & Tools', 'Tools and Technologies', 'S K I L L S', 'Areas of Expertise'],
        'sum': ['Summary', 'Profile', 'ABOUT ME', 'Career Objective', 'Professional Summary']}
DEGREES = [(4, 'PhD in Physics'), (4, 'Doctor of Philosophy, Economics'), (3, 'Master of Business Administration'), (3, 'MSc Data Science'), (3, "Master's in Design"), (3, 'M.Sc. Chemistry'), (3, 'MBA'), (3, 'MS in Computer Science'), (3, 'M.Phil Education'),
           (2, 'BSc Computer Science'), (2, 'B.Sc. Mathematics'), (2, 'Bachelor of Commerce'), (2, "Bachelor's degree in Law"), (2, 'BS Computer Science'), (2, 'BBA Marketing'), (2, 'BSCS'), (2, 'B.Tech Electronics'), (2, 'B.Com'), (2, 'B.A. English'), (2, 'MBBS'), (1, 'Diploma in Information Technology'), (1, 'Associate Degree in Networking'), (1, 'Intermediate in Computer Science (ICS)'), (0, 'High School Certificate'), (0, 'Matriculation, Science')]
SHOWN = [('React', 'React.js'), ('React', 'ReactJS'), ('Excel', 'Microsoft Excel'), ('Node.js', 'NodeJS'), ('REST APIs', 'RESTful APIs'), ('SQL', 'SQL'), ('Docker', 'docker'), ('C++', 'C++'), ('C#', 'C#'), ('.NET', 'ASP.NET'), ('Payroll', 'payroll'), ('Figma', 'Figma'), ('Kubernetes', 'k8s'), ('CI/CD', 'CI/CD'), ('Power BI', 'Power BI'), ('PostgreSQL', 'Postgres'), ('Microsoft 365', 'Office 365')]
LISTED = [('Python', 'Python'), ('Canva', 'Canva'), ('Django', 'Django'), ('SEO', 'SEO'), ('Git', 'GitHub'), ('Tableau', 'Tableau'), ('Linux', 'Ubuntu'), ('MongoDB', 'MongoDB'), ('Java', 'Java'), ('CSS', 'CSS3'), ('HTML', 'HTML5')]
# Words that look like a skill but are not
TRAPS = [('Excel', 'I excel at working with people.'), ('Go', 'Ready to go the extra mile.'), ('Java', 'Wrote JavaScript widgets.'), ('Docker', 'No experience with Docker yet.'), ('Kubernetes', 'Keen to learn Kubernetes.'), ('SQL', 'Set up MySQL.'), ('Swift', 'Known for swift replies.')]
AS_OF = (2026, 12)


def months(spans):
    end = total = 0
    for a, b in sorted(spans):
        if b > end:
            total += b - max(a, end)
            end = b
    return total


def make(i):
    name = f'{R.choice(FIRST)} {R.choice(LAST)}'
    style = R.choice(list(STYLES))
    d, sep, now = STYLES[style], R.choice(SEPS), R.choice(NOW)
    if style in ('iso', 'isod', 'slash', 'slash1', 'dmy', 'dash', 'year') and sep in ('-', '–'):
        sep = ' - '
    y, m = R.randint(2008, 2019), R.randint(1, 12)
    jobs, spans, cur = [], [], y * 12 + m - 1
    for n in range(R.randint(1, 4)):
        length = R.randint(7, 40)
        a, b = cur, cur + length
        last = b >= AS_OF[0] * 12 + AS_OF[1] - 2 or R.random() < 0.2
        s = d(a // 12, a % 12 + 1)
        if style == 'year':
            a = a // 12 * 12
            b = max(b, a + 12) // 12 * 12
        if last:
            jobs.append((s, now))
            spans.append((a, AS_OF[0] * 12 + AS_OF[1] - 1))
            break
        jobs.append((s, d(b // 12, b % 12 + 1)))
        spans.append((a, b if style == 'year' else b + 1))
        cur = b + R.choice([-5, 0, 1, 2, 9, 14])
    level, degree = R.choice(DEGREES)
    shown, listed = R.sample(SHOWN, 3), R.sample(LISTED, 3)
    shown_l = {l for l, _ in shown}
    trap = R.choice([t for t in TRAPS if t[0] not in shown_l and t[0] not in {l for l, _ in listed}])
    order, body = R.random() < 0.5, []
    for n, (a, b) in enumerate(jobs):
        t, f, span = R.choice(TITLES), R.choice(FIRMS), f'{a}{sep}{b}'
        kind = i % 5
        body += {0: [f'{t}, {f}', span], 1: [f'{t} | {f} | {span}'], 2: [span, t, f], 3: [f'{t} ({span})', f], 4: [f'{t}, {f}   {span}']}[kind]
        if n < 3:
            body.append(f'- Used {shown[n][1]} every week' if n < len(shown) else '- Helped customers')
        body.append('- ' + (trap[1] if n == 0 else 'Worked with a team of 12 people'))
    used = shown[:min(3, len(jobs))]
    if order:
        body = body
    email = f'{FIRST[i % len(FIRST)].encode("ascii", "ignore").decode().lower()}.{i}@{R.choice(["example.com", "mail.example.co.uk", "my-site.example.org"])}'
    phone = R.choice(['+92 300 1234567', '(042) 3578-9012', '+44 20 7946 0958', '0321-1234567', '+1 (555) 123-4567'])
    head = {0: [name, f'{email} | {phone}'], 1: ['Curriculum Vitae', f'Name: {name}', f'Email: {email}', f'Phone: {phone}'], 2: [name.upper(), R.choice(TITLES), phone, email], 3: ['RESUME', '', name, f'Lahore, Pakistan | {phone} | {email}'], 4: [f'{name}, PhD' if level == 4 else name, f'E: {email}  P: {phone}']}[(i // 5) % 5]
    if (i // 5) % 5 == 2:
        name = name.upper()
    uni = f'{R.choice(["City University", "National College", "Institute of Science"])}, {R.randint(2000, 2008)} - {R.randint(2009, 2012)}'
    sec = {'sum': [R.choice(HEAD['sum']), 'Reliable and curious, with 20 projects behind me.'], 'exp': [R.choice(HEAD['exp'])] + body, 'edu': [R.choice(HEAD['edu']), degree, uni],
           'skills': [R.choice(HEAD['skills']), R.choice([', ', ' | ', '\n', ' / ', '; ']).join(w for _, w in listed)]}
    names = ['sum', 'exp', 'edu', 'skills']
    if order:
        names = ['sum', 'skills', 'edu', 'exp']
    if R.random() < 0.3:
        names.remove('sum')
    text = '\n'.join(head) + '\n\n' + '\n\n'.join('\n'.join(sec[n]) for n in names)
    return {'text': text, 'name': name, 'email': email, 'months': months(spans), 'education': level, 'shown': sorted({l for l, _ in used}), 'listed': sorted({l for l, _ in listed}), 'not': trap[0], 'style': style}


if __name__ == '__main__':
    out = [make(i) for i in range(400)]
    Path(__file__).parents[1].joinpath('shared/test-cvs.json').write_text(json.dumps(out, ensure_ascii=False, indent=0), encoding='utf8')
    print(len(out), date.today())
