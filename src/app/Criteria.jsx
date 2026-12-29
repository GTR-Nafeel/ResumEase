import { useState } from 'react'
import { X, Plus, ArrowRightLeft, TriangleAlert } from 'lucide-react'
import { useStore } from '../lib/store.jsx'
import { DEFAULT_CUTOFF, DEFAULT_WEIGHTS, EDUCATION, checkWording, parseJob } from '../lib/engine.js'
import { SKILL_NAMES } from '../lib/skills.js'
import { Field } from '../components/ui.jsx'

export default function Criteria() {
  const { role, setRole, ranked } = useStore()
  const [jd, setJd] = useState(role.jd)
  const risky = checkWording(jd)
  const total = Object.values(role.weights).reduce((a, b) => a + b, 0) || 1
  const above = ranked.filter((c) => c.score >= role.cutoff).length
  return <div className="grid lg:grid-cols-2 gap-x-12 gap-y-10 items-start">
    <section className="grid gap-4">
      <h1 className="text-3xl">What this job needs</h1>
      <Picker kind="must" title="Must-haves" color="bg-yellow" /><Picker kind="nice" title="Nice-to-haves" color="bg-mint" />
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Experience (years)"><input type="number" min="0" max="40" className="field" value={role.minYears} onChange={(e) => setRole({ minYears: Math.max(0, Math.min(40, Number(e.target.value) || 0)) })} /></Field>
        <Field label="Education" hint={role.education >= 2 ? 'A degree rule can screen out people who can do the job. Choose Any if it is not essential.' : ''}><select className="field" value={role.education} onChange={(e) => setRole({ education: Number(e.target.value) })}>{EDUCATION.map((e, i) => <option key={e} value={i}>{e}</option>)}</select></Field>
      </div>
      <h2 className="text-2xl mt-4">How much each part counts</h2>
      {[['must', 'Must-haves'], ['nice', 'Nice-to-haves'], ['experience', 'Experience'], ['education', 'Education']].map(([k, l]) => <label key={k} className="grid grid-cols-[8.5rem_1fr_3rem] items-center gap-3"><span className="font-semibold">{l}</span><input type="range" min="0" max="100" step="5" className="h-11 accent-(--blue)" value={role.weights[k]} onChange={(e) => setRole({ weights: { ...role.weights, [k]: Number(e.target.value) } })} /><span className="tabular-nums text-right">{Math.round((role.weights[k] / total) * 100)}%</span></label>)}
      <label className="grid grid-cols-[8.5rem_1fr_3rem] items-center gap-3 border-t border-line pt-3"><span className="font-semibold">Cut-off score</span><input type="range" min="0" max="100" step="5" className="h-11 accent-(--blue)" value={role.cutoff} onChange={(e) => setRole({ cutoff: Number(e.target.value) })} /><span className="tabular-nums text-right">{role.cutoff}</span></label>
      <p className="rounded-xl bg-panel p-4"><b>{above} of {ranked.length}</b> candidates meet the cut-off with these settings. Nobody is rejected automatically.</p>
      <div className="flex flex-wrap gap-2"><button className="btn btn-line" onClick={() => setRole({ weights: { ...DEFAULT_WEIGHTS }, cutoff: DEFAULT_CUTOFF }, { say: 'Weights reset' })}>Reset weights</button>
</div>
    </section>
    <section className="grid gap-4">
      <h2 className="text-3xl">Job post</h2>
      <textarea className="field min-h-96 leading-relaxed" aria-label="Job post" value={jd} onChange={(e) => { setJd(e.target.value); setRole({ jd: e.target.value }) }} />
      <div><button className="btn btn-main" disabled={!jd.trim()} onClick={() => setRole({ jd, ...parseJob(jd) }, { say: 'Criteria replaced from the job post' })}>Read criteria from this post</button><p className="text-sm text-soft mt-2">This replaces the criteria on this page. You can undo it.</p></div>
      {risky.length > 0 ? <div className="rounded-xl bg-pink text-pen p-4"><h3 className="text-lg flex gap-2 items-center mb-2"><TriangleAlert size={20} aria-hidden="true" />Wording to rethink</h3><ul className="grid gap-2">{risky.map((r) => <li key={r.word}><b>“{r.word}”</b> {r.why}</li>)}</ul></div>
        : <p className="text-soft">No exclusionary wording found from our list. Have a person read it too.</p>}
    </section>
  </div>
}
function Picker({ kind, title, color }) {
  const { role, setRole } = useStore()
  const [text, setText] = useState('')
  const list = role.criteria.filter((c) => c.kind === kind)
  const add = (e) => {
    e.preventDefault()
    const t = text.trim(); if (!t) return
    const label = SKILL_NAMES.find((s) => s.toLowerCase() === t.toLowerCase()) ?? t
    if (!role.criteria.some((c) => c.label.toLowerCase() === label.toLowerCase())) setRole({ criteria: [...role.criteria, { id: label.toLowerCase(), label, kind }] })
    setText('')
  }
  return <div className="rounded-2xl bg-panel p-4">
    <h2 className="text-xl mb-3">{title}</h2>
    <ul className="flex flex-wrap gap-2 mb-3">{list.map((c) => <li key={c.label} className={`${color} text-pen rounded-md inline-flex items-center font-semibold pl-3`}>{c.label}
      <button className="size-10 grid place-items-center hover:bg-black/10" title={kind === 'must' ? 'Make nice-to-have' : 'Make must-have'} aria-label={`Move ${c.label} to ${kind === 'must' ? 'nice-to-haves' : 'must-haves'}`} onClick={() => setRole({ criteria: role.criteria.map((x) => (x === c ? { ...c, kind: kind === 'must' ? 'nice' : 'must' } : x)) })}><ArrowRightLeft size={15} /></button>
      <button className="size-10 grid place-items-center rounded-r-md hover:bg-black/10" aria-label={`Remove ${c.label}`} onClick={() => setRole({ criteria: role.criteria.filter((x) => x !== c) }, { say: `${c.label} removed` })}><X size={16} /></button></li>)}
      {!list.length && <li className="text-soft">None yet.</li>}</ul>
    <form onSubmit={add} className="flex gap-2"><input className="field" list="skills" aria-label={`Add to ${title.toLowerCase()}`} placeholder="Skill or phrase" value={text} onChange={(e) => setText(e.target.value)} /><button className="btn btn-line"><Plus size={18} aria-hidden="true" />Add</button></form>
    {kind === 'must' && <datalist id="skills">{SKILL_NAMES.map((s) => <option key={s} value={s} />)}</datalist>}
  </div>
}
