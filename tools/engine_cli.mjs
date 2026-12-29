// Reads {texts, job, asOf} on stdin and prints what the browser's engine says. Used by the parity test.
import { scoreResume, parseJob } from '../src/lib/engine.js'
let raw = ''
for await (const c of process.stdin) raw += c
const { texts, jobs, posts = [], asOf } = JSON.parse(raw), at = new Date(asOf[0], asOf[1] - 1, 28)
const strip = ({ criteria, minYears, education }) => ({ criteria, minYears, education })
console.log(JSON.stringify({ cvs: texts.map((t, i) => { const r = scoreResume(t, jobs[i % jobs.length], at); return { score: r.score, name: r.cv.name, email: r.cv.email, years: r.cv.years, from: r.cv.yearsFrom, education: r.cv.education.level, lone: r.cv.lone, statuses: Object.fromEntries(r.criteria.map((c) => [c.label, c.status])) } }), posts: posts.map((p) => strip(parseJob(p))) }))
