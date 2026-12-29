# ResumEase

AI powered HR assistant: a job portal, resume builder, interview blogs, automatic CV shortlisting and interview scheduling in one place.

A React app with a Django backend. It replaces the original all-Django version.

## Run it

You need Python 3.11+ and Node 20.19+. For photos and scanned CVs, also install [Tesseract](https://tesseract-ocr.github.io/tessdoc/Installation.html). For old `.doc` files, LibreOffice.

```bash
cp .env.example .env                 # Windows: copy .env.example .env
python -m venv .venv
source .venv/bin/activate            # Windows: .venv\Scripts\activate
pip install -r backend/requirements.txt
npm install

python backend/manage.py migrate
python backend/manage.py seed_demo   # sample accounts; prints their password
```

Then, in two terminals:

```bash
npm run server     # Django on http://localhost:8000
npm run dev        # the site on http://localhost:5173
```

For your own admin account: `python backend/manage.py createsuperuser`. Django's admin is at `/django-admin/`.

## Put it online

`npm run build`, then Django serves the site and the API together from one address. The `Dockerfile` does all of it:

```bash
docker build -t resumease .
docker run -p 8000:8000 -v resumease:/data --env-file .env resumease
```

Set `DEBUG=0`, a `SECRET_KEY`, `SITE_URL` (with https), `ALLOWED_HOSTS` and the `EMAIL_` settings first. Behind a proxy, set `NUM_PROXIES=1`. Use PostgreSQL with `DATABASE_URL` for real traffic. Keep `/data` on a disk that survives restarts: CVs are stored there.

Run these once a day with cron or your host's scheduler:

```bash
python backend/manage.py send_reminders   # interviews tomorrow; Excel list for jobs that closed
python backend/manage.py tidy             # removes things deleted 30 days ago, retries unsent email
```

## Tests

```bash
npm test
```

The backend tests read 400 invented CVs with known answers (`shared/test-cvs.json`) and check that the browser and the server give every CV the same score.

## Who can do what

| Account | Pages |
| --- | --- |
| Visitor | Home, search, jobs, blogs and comments, about, contact, resume builder |
| Applicant | Apply with a file or a built resume, see the match and why, interview slot, messages |
| Company | Recruitment hub (shortlist, criteria, compare, pipeline, fairness, insights), jobs, interviews, departments, attendance, publishers, outbox |
| Publisher | Write, edit and delete blogs, manage categories |
| Site admin | Users, companies, subscriptions, messages, monthly charts |

## How scoring works

Skills 40%, experience 30%, education 30%. At 70% a candidate is shortlisted. A company can change the weights and the mark for each job.

- A skill shown in work, projects or certificates counts in full. A skill that is only listed counts for 60%.
- Skills split into must-haves (32) and nice-to-haves (8). With no nice-to-haves, must-haves take all 40.
- Experience is total years worked against the years asked for. Overlapping jobs count once.
- Word similarity (cosine) between the job post and the CV is shown but not scored, because copying the post would raise it.

Fixed rules, no randomness and no language model: the same CV and settings always give the same score.

## Known limits

- Reading is rule-based. It is exact on the styles it knows and can miss unusual ones, so CVs it is unsure about are marked "to check".
- Photos can be misread. Their email address has to be confirmed by a person before anything is sent.
- English CVs only. Skills come from `shared/skills.json` plus any phrase a company adds.
- Payment is not connected. Any company can switch plan for free until it is.
- Each company has one login.
- The Fairness tab is not a legal bias audit. Check the rules where you hire.

## Where things are

- `shared/`: skills, plans and test CVs, used by both sides
- `backend/core/engine.py` and `src/lib/engine.js`: the scoring rules. Change both together; the tests fail if they differ.
- `backend/core/extract.py`: reading PDF, Word, photos and scans
- `backend/core/changes.py`: who may change what
- `backend/core/mailer.py`: every email
- `src/`: the site
- `npm run build:single`: a one-file demo that needs no server

## Team

Hadia Shahid, Muhammad Nafeel, Muhammad Zeeshan and Tahir Shafique
