import { useRef, useState } from 'react'
import { MapPin, CalendarDays, Building2, Search, FileUp, FilePenLine, CalendarCheck } from 'lucide-react'
import { useStore, stageName } from '../lib/store.jsx'
import { isOpen, longDate, niceDate } from '../lib/schedule.js'
import { EDUCATION, scoreResume } from '../lib/engine.js'
import { ACCEPT, readFile } from '../lib/files.js'
import { SERVER } from '../lib/api.js'
import { resumeText } from '../lib/resume.js'
import { PageHead } from './SiteLayout.jsx'
import SignIn from './SignIn.jsx'
import { NotFound } from './Pages.jsx'
import { Empty, Loader, ScoreBar, cx } from '../components/ui.jsx'

const TONE = { Onsite: 'bg-mint', Remote: 'bg-yellow', Hybrid: 'bg-pink' }
export const TypeTag = ({ type }) => <span className={cx('rounded px-2.5 py-0.5 text-sm font-semibold text-pen', TONE[type])}>{type}</span>
export function JobCard({ job, extra }) {
  const open = isOpen(job)
  return <article className="lift rounded-2xl border-2 border-line bg-raised p-6 flex flex-col gap-3"><div className="flex justify-between items-start gap-3"><h3 className="text-xl">{job.title}</h3><TypeTag type={job.type} /></div>
    <p className="text-soft flex flex-wrap gap-x-4 gap-y-1"><span className="inline-flex items-center gap-1.5"><Building2 size={16} aria-hidden="true" />{job.postedBy}</span>{job.place && <span className="inline-flex items-center gap-1.5"><MapPin size={16} aria-hidden="true" />{job.place}</span>}<span className="inline-flex items-center gap-1.5"><CalendarDays size={16} aria-hidden="true" />{open ? 'Closes' : 'Closed'} {longDate(job.deadline)}</span></p>
    {extra}<div className="mt-auto pt-2">{open ? <a className="btn btn-pen dark:bg-tint" href={`#job-${job.id}`}>View details</a> : <span className="btn border-2 border-line text-soft">Job closed</span>}</div></article>
}
export function Jobs() {
  const { state } = useStore()
  const [q, setQ] = useState(''), [type, setType] = useState('All')
  const list = state.roles.filter((j) => (type === 'All' || j.type === type) && `${j.title} ${j.postedBy} ${j.place} ${j.jd}`.toLowerCase().includes(q.toLowerCase().trim())).sort((a, b) => isOpen(b) - isOpen(a) || a.deadline.localeCompare(b.deadline))
  return <><PageHead title="Jobs">Every job here is matched against your CV when you apply, and you see the result straight away.</PageHead>
    <div className="wrap py-10"><div className="flex flex-wrap gap-3 mb-6"><div className="relative grow max-w-md"><Search size={18} className="absolute left-3 top-3.5 text-soft" aria-hidden="true" /><input className="field pl-10!" aria-label="Search jobs" placeholder="Title, company or skill" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div role="group" aria-label="Job type" className="flex flex-wrap gap-2">{['All', 'Onsite', 'Remote', 'Hybrid'].map((t) => <button key={t} aria-pressed={type === t} className={cx('btn', type === t ? 'btn-pen dark:bg-tint' : 'btn-line')} onClick={() => setType(t)}>{t}</button>)}</div></div>
      {list.length ? <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">{list.map((j) => <JobCard key={j.id} job={j} />)}</div> : <Empty title="No jobs match">Try a shorter search or another type.</Empty>}</div></>
}
/** The job post, with its headings and lists. */
export function Post({ text }) {
  return <div className="grid gap-2.5 text-lg">{text.split('\n').map((l, i) => { const t = l.trim(); return !t ? null : /^[-•*]\s/.test(t) ? <p key={i} className="flex gap-3"><span className="mt-2.5 size-2 rounded-full bg-orange shrink-0" />{t.slice(2)}</p> : t.length < 45 && !/[.!?:,]$/.test(t) ? <h2 key={i} className="text-xl mt-4">{t}</h2> : <p key={i}>{t}</p> })}</div>
}
export function JobPage({ id }) {
  const { state, me } = useStore()
  const job = state.roles.find((r) => r.id === id)
  if (!job) return <NotFound />
  const mine = me && state.candidates.find((c) => c.roleId === id && c.applicantId === me.id)
  return <><PageHead title={job.title}><span className="flex flex-wrap items-center gap-3"><TypeTag type={job.type} />{job.postedBy}{job.place && `, ${job.place}`}</span></PageHead>
    <div className="wrap py-10 grid lg:grid-cols-[1fr_320px] gap-10 items-start"><Post text={job.jd.split('\n')[0].trim() === job.title ? job.jd.split('\n').slice(1).join('\n') : job.jd} />
      <aside className="card grid gap-4 lg:sticky lg:top-24"><dl className="grid gap-3">{[['Closes', longDate(job.deadline)], ['Education', EDUCATION[job.education]], ['Experience', job.minYears ? `${job.minYears}+ years` : 'Any'], ['Interviews', `${niceDate(job.window.from)} to ${niceDate(job.window.to)}`]].map(([k, v]) => <div key={k}><dt className="text-sm text-soft">{k}</dt><dd className="font-semibold">{v}</dd></div>)}</dl>
        {mine ? <a className="btn btn-main" href={`#result-${mine.id}`}>See your result</a> : isOpen(job) ? <a className="btn btn-main" href={`#apply-${id}`}>Apply for this job</a> : <p className="font-semibold">This job is closed.</p>}<a className="btn btn-line" href="#jobs">All jobs</a></aside></div></>
}
export function Apply({ id }) {
  const { state, me, apply } = useStore()
  const input = useRef(null)
  const [over, setOver] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('')
  const job = state.roles.find((r) => r.id === id)
  if (!job || !isOpen(job)) return <NotFound title="This job is not open" />
  if (me?.kind !== 'applicant') return <SignIn need="applicant" />
  const mine = state.candidates.find((c) => c.roleId === id && c.applicantId === me.id)
  if (mine) return <><PageHead title="You have already applied" /><div className="wrap py-10"><a className="btn btn-main" href={`#result-${mine.id}`}>See your result</a></div></>
  const send = async (get) => { setBusy(true); setError(''); try { location.hash = `result-${await get()}` } catch (e) { setError(e.message); setBusy(false) } }
  const read = (file) => file && send(async () => (SERVER ? apply(job, null, file) : apply(job, await readFile(file), file.name)))
  const built = resumeText(state.resume), ready = state.resume.name && state.resume.email
  return <><PageHead title={`Apply: ${job.title}`}>{job.postedBy}</PageHead>{busy && <Loader text="Reading your resume" />}
    <div className="wrap py-10 grid lg:grid-cols-2 gap-6"><section onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); read(e.dataTransfer.files[0]) }} className={cx('rounded-3xl p-3 transition', over ? 'bg-orange text-pen' : 'bg-pen text-white')}><div className="rounded-2xl border-2 border-dashed border-current/60 p-8 grid justify-items-center gap-4 text-center h-full content-center"><FileUp size={44} strokeWidth={1.5} aria-hidden="true" /><h2 className="text-2xl">Upload your resume</h2><p className="opacity-85">Drop it here, or choose a file. PDF, Word, text, or a clear photo.</p><input ref={input} type="file" accept={ACCEPT} className="hidden" onChange={(e) => { read(e.target.files[0]); e.target.value = '' }} /><button className="btn btn-main" onClick={() => input.current.click()}>Choose file and apply</button></div></section>
      <section className="card p-8! grid justify-items-center content-center gap-4 text-center"><FilePenLine size={44} strokeWidth={1.5} aria-hidden="true" /><h2 className="text-2xl">{ready ? 'Use the resume you built' : "Don't have a resume?"}</h2>{ready ? <><p>{state.resume.name}, {state.resume.profession}</p><button className="btn btn-pen dark:bg-tint" disabled={busy} onClick={() => send(() => apply(job, built, 'Built with ResumEase'))}>Apply with it</button><a className="font-semibold text-blue underline underline-offset-4" href="#resume-builder">Edit it first</a></> : <><p>Build one in three short steps, then come back.</p><a className="btn btn-pen dark:bg-tint" href="#resume-builder">Build your resume now</a></>}</section>
      {error && <p role="alert" className="lg:col-span-2 rounded-xl bg-pink text-pen p-4">{error}</p>}</div></>
}
export function Result({ id }) {
  const { state, me } = useStore()
  const c = state.candidates.find((x) => x.id === id), job = c && state.roles.find((r) => r.id === c.roleId)
  if (!c || !job || !me || c.applicantId !== me.id) return <NotFound />
  const r = scoreResume(c.text, job, new Date(c.addedAt)), score = c.override?.score ?? r.score, passed = score >= job.cutoff
  const slot = state.interviews.find((i) => i.candidateId === id)
  return <><section className={passed ? 'bg-mint text-pen' : 'bg-panel'}><div className="wrap py-12 grid sm:grid-cols-[auto_1fr] gap-8 items-center"><p className="text-8xl font-bold tracking-tighter leading-none tabular-nums">{score}%</p><div><h1 className="text-3xl sm:text-4xl mb-2">{passed ? "You're on the shortlist" : 'Below the shortlist mark'}</h1><p className="text-lg max-w-xl">{passed ? `Your CV matches ${job.title} at ${job.postedBy}.` : `${job.title} needs ${job.cutoff}% for automatic shortlisting. A person can still review your CV.`}</p></div></div></section>
    <div className="wrap py-10 grid lg:grid-cols-2 gap-10"><section>{slot && <div className="rounded-2xl bg-pen text-white p-6 mb-6 flex gap-4"><CalendarCheck size={30} className="text-yellow shrink-0" aria-hidden="true" /><div><h2 className="text-xl mb-1">Your interview is booked</h2><p className="text-lg">{niceDate(slot.date, { weekday: 'long', day: 'numeric', month: 'long' })}, {slot.start} to {slot.end}</p></div></div>}
      <h2 className="text-2xl mb-4">Where your points came from</h2><ScoreBar parts={r.parts} tall /><dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3">{r.parts.map((p) => <div key={p.id}><dt className="text-soft text-sm">{p.label}</dt><dd className="font-semibold">{Math.round(p.points)} of {Math.round(p.max)}</dd></div>)}</dl></section>
      <section><h2 className="text-2xl mb-4">How to improve it</h2><ul className="grid gap-3">{r.criteria.filter((k) => k.status !== 'shown').slice(0, 5).map((k) => <li key={k.label} className="border-b border-line pb-3"><b>{k.label}</b> <span className="text-soft">{k.status === 'listed' ? 'is in your skills list. Add a line about where you used it.' : "wasn't found. If you have used it, say where."}</span></li>)}{!r.criteria.some((k) => k.status !== 'shown') && <li>Every skill in the post shows up in your work. Nothing to fix.</li>}</ul>
        <div className="flex flex-wrap gap-2 mt-6"><a className="btn btn-main" href="#applications">My applications</a><a className="btn btn-line" href="#blogs">Prepare for the interview</a></div></section></div></>
}
export function Applications() {
  const { state, me } = useStore()
  if (me?.kind !== 'applicant') return <SignIn need="applicant" />
  const mine = state.candidates.filter((c) => c.applicantId === me.id && state.roles.some((r) => r.id === c.roleId))
  const inbox = state.outbox.filter((m) => state.server || m.to === me.email || mine.some((c) => c.text.includes(m.to)))
  return <><PageHead title="My applications" /><div className="wrap py-10 grid gap-10">{mine.length ? <div className="overflow-x-auto"><table className="table"><thead><tr><th>Job</th><th>Match</th><th>Status</th><th>Interview</th><th /></tr></thead><tbody>{mine.map((c) => { const j = state.roles.find((r) => r.id === c.roleId), s = c.override?.score ?? scoreResume(c.text, j, new Date(c.addedAt)).score, i = state.interviews.find((x) => x.candidateId === c.id); return <tr key={c.id}><td><b>{j.title}</b><br /><span className="text-soft">{j.postedBy}</span></td><td className="text-2xl font-bold tabular-nums">{s}%</td><td>{c.stage === 'new' ? (s >= j.cutoff ? 'Shortlisted' : 'Waiting for review') : stageName(c.stage)}</td><td>{i ? `${niceDate(i.date)}, ${i.start}` : 'Not booked'}</td><td><a className="font-semibold text-blue underline underline-offset-4" href={`#result-${c.id}`}>See result</a></td></tr> })}</tbody></table></div> : <Empty title="No applications yet"><a className="btn btn-main mt-2" href="#jobs">Find a job</a></Empty>}
    {inbox.length > 0 && <section><h2 className="text-2xl mb-4">Messages to you</h2><div className="grid gap-3">{inbox.map((m) => <details key={m.id} className="card"><summary className="font-semibold min-h-8">{m.subject}</summary><p className="whitespace-pre-wrap mt-3">{m.body}</p></details>)}</div></section>}</div></>
}
