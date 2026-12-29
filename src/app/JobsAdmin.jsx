import { useState } from 'react'
import { Plus, Search } from 'lucide-react'
import { useStore, uid } from '../lib/store.jsx'
import { parseJob, EDUCATION } from '../lib/engine.js'
import { makeJob } from '../lib/sample.js'
import { isOpen, longDate, isoDay } from '../lib/schedule.js'
import { TypeTag } from '../site/Jobs.jsx'
import { Dialog, Empty, Field, Switch } from '../components/ui.jsx'

export default function JobsAdmin() {
  const { state, mine, plan, update } = useStore()
  const [q, setQ] = useState(''), [type, setType] = useState('All'), [form, setForm] = useState(null), [del, setDel] = useState(null)
  const list = mine.filter((j) => (type === 'All' || j.type === type) && j.title.toLowerCase().includes(q.toLowerCase().trim()))
  const remove = (j) => { update((s) => ({ roles: s.roles.filter((r) => r.id !== j.id), candidates: s.candidates.filter((c) => c.roleId !== j.id), interviews: s.interviews.filter((i) => i.roleId !== j.id) }), { say: `${j.title} deleted` }); setDel(null) }
  return <><div className="flex flex-wrap items-center gap-3 mb-6"><h1 className="text-3xl mr-auto">Jobs</h1><button className="btn btn-main" onClick={() => setForm(mine.length >= plan.roles ? 'limit' : {})}><Plus size={18} />Add job</button></div>
    <div className="flex flex-wrap gap-2 mb-4"><div className="relative grow max-w-sm"><Search size={18} className="absolute left-3 top-3.5 text-soft" aria-hidden="true" /><input className="field pl-10!" aria-label="Search jobs" placeholder="Search by title" value={q} onChange={(e) => setQ(e.target.value)} /></div><select className="field w-auto!" aria-label="Type" value={type} onChange={(e) => setType(e.target.value)}>{['All', 'Onsite', 'Remote', 'Hybrid'].map((t) => <option key={t}>{t}</option>)}</select></div>
    {list.length ? <div className="overflow-x-auto"><table className="table"><thead><tr><th>Job title</th><th>Type</th><th>Deadline</th><th>CVs</th><th>Actions</th></tr></thead><tbody>{list.map((j) => <tr key={j.id}><td><b>{j.title}</b><br /><span className="text-soft">{[j.team, j.place].filter(Boolean).join(', ')}</span></td><td><TypeTag type={j.type} /></td><td className="whitespace-nowrap">{longDate(j.deadline)}{!isOpen(j) && <span className="block text-soft">Closed</span>}</td><td><a href="#shortlist" className="font-semibold text-blue underline underline-offset-4" onClick={() => update({ roleId: j.id })}>{state.candidates.filter((c) => c.roleId === j.id).length}</a></td><td><div className="flex gap-1"><a className="btn btn-quiet px-3 text-blue" href={`#job-${j.id}`}>View</a><button className="btn btn-quiet px-3 text-blue" onClick={() => setForm(j)}>Edit</button><button className="btn btn-quiet px-3 text-soft" onClick={() => setDel(j)}>Delete</button></div></td></tr>)}</tbody></table></div> : <Empty title={mine.length ? 'No jobs match' : 'No jobs yet'}>{mine.length ? 'Try another search or type.' : 'Add one and it appears on the public jobs page.'}</Empty>}
    {form === 'limit' ? <Dialog title="You've reached your job limit" onClose={() => setForm(null)}><p className="mb-5">The {plan.name} plan has room for {plan.roles} jobs. Delete one, or move to a bigger plan.</p><a href="#pricing" className="btn btn-main">See plans</a></Dialog> : form && <JobForm job={form.id ? form : null} onClose={() => setForm(null)} />}
    {del && <Dialog title={`Delete ${del.title}?`} onClose={() => setDel(null)}><p className="mb-5">Its CVs and interviews go too.</p><div className="flex gap-2"><button className="btn btn-pen dark:bg-tint" onClick={() => remove(del)}>Delete job</button><button className="btn btn-line" onClick={() => setDel(null)}>Keep it</button></div></Dialog>}</>
}
function JobForm({ job, onClose }) {
  const { me, update } = useStore()
  const [f, setF] = useState(() => job ?? { ...makeJob({ title: '', jd: '', owner: me.id, postedBy: me.name }) })
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value }), win = (k, num) => (e) => setF({ ...f, window: { ...f.window, [k]: num ? Math.max(1, Number(e.target.value) || 1) : e.target.value } })
  const w = f.window, found = parseJob(f.jd)
  const wrong = w.to < w.from ? 'The last interview day is before the first.' : w.end <= w.start ? 'Interviews end before they start.' : ''
  const saveJob = (e) => { e.preventDefault(); if (wrong) return
    if (job) update((s) => ({ roles: s.roles.map((r) => (r.id === job.id ? { ...r, ...f } : r)) }), { say: `${f.title} saved` })
    else { const id = uid(); update((s) => ({ roles: [...s.roles, { ...f, ...found, id, title: f.title.trim() }], roleId: id }), { say: `${f.title} is live on the jobs page` }) }
    onClose() }
  return <Dialog title={job ? 'Edit job' : 'Add job'} onClose={onClose} wide><form className="grid gap-5" onSubmit={saveJob}>
    <div className="grid sm:grid-cols-2 gap-4"><Field label="Job title"><input required autoFocus className="field" value={f.title} onChange={set('title')} /></Field><Field label="Department"><input className="field" value={f.team} onChange={set('team')} /></Field><Field label="Location"><input className="field" value={f.place} onChange={set('place')} /></Field><div className="grid grid-cols-2 gap-4"><Field label="Type"><select className="field" value={f.type} onChange={set('type')}>{['Onsite', 'Remote', 'Hybrid'].map((t) => <option key={t}>{t}</option>)}</select></Field><Field label="Deadline"><input required type="date" min={job ? undefined : isoDay()} className="field" value={f.deadline} onChange={set('deadline')} /></Field></div></div>
    <Field label="Job post" hint={job ? 'To change how CVs are scored, use the Criteria tab.' : f.jd.trim() ? `Skills found: ${found.criteria.map((c) => c.label).join(', ') || 'none yet'}. Experience: ${found.minYears || 'any'}. Education: ${EDUCATION[found.education]}.` : 'Include duties, requirements, education and years of experience. The scoring criteria are read from it.'}><textarea required className="field min-h-48" value={f.jd} onChange={set('jd')} /></Field>
    <fieldset className="card grid gap-4"><legend className="sr-only">Interviews</legend><h3 className="text-xl">Interviews</h3><div className="grid grid-cols-2 sm:grid-cols-3 gap-4"><Field label="First day"><input required type="date" className="field" value={w.from} onChange={win('from')} /></Field><Field label="Last day"><input required type="date" className="field" value={w.to} onChange={win('to')} /></Field><Field label="Minutes each"><input required type="number" min="5" max="240" className="field" value={w.minutes} onChange={win('minutes', 1)} /></Field><Field label="Start time"><input required type="time" className="field" value={w.start} onChange={win('start')} /></Field><Field label="End time"><input required type="time" className="field" value={w.end} onChange={win('end')} /></Field><Field label="Most per day"><input required type="number" min="1" max="50" className="field" value={w.perDay} onChange={win('perDay', 1)} /></Field></div>
      <Switch checked={f.autoSchedule} onChange={(autoSchedule) => setF({ ...f, autoSchedule })}>Book a slot when an applicant is shortlisted</Switch>{wrong && <p role="alert" className="rounded-lg bg-pink text-pen px-3 py-2">{wrong}</p>}</fieldset>
    <div><button className="btn btn-main" disabled={!!wrong}>{job ? 'Save job' : 'Post job'}</button></div></form></Dialog>
}
