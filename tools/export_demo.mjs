// Writes shared/demo.json from the app's sample data, for `python backend/manage.py seed_demo`.
import { writeFileSync } from 'node:fs'
import { ROLES, CANDIDATES } from '../src/lib/sample.js'
import { BLOGS, CATEGORIES, COMMENTS, DEMO_USERS, DEPARTMENTS, EMPLOYEES, SUBSCRIPTIONS, SAMPLE_RESUME } from '../src/lib/content.js'
import { isoDay } from '../src/lib/schedule.js'
writeFileSync(new URL('../shared/demo.json', import.meta.url), JSON.stringify({ made: isoDay(), roles: ROLES, candidates: CANDIDATES, blogs: BLOGS, categories: CATEGORIES, comments: COMMENTS, users: DEMO_USERS, departments: DEPARTMENTS, employees: EMPLOYEES, subscriptions: SUBSCRIPTIONS, resume: SAMPLE_RESUME }, null, 1))
