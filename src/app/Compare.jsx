import { useState } from 'react'
import { useStore, stageName } from '../lib/store.jsx'
import { EDUCATION, hideIdentity } from '../lib/engine.js'
import { Band, Empty, ScoreBar, cx } from '../components/ui.jsx'
const SAY = { shown: 'Shown in work', listed: 'Listed only', missing: 'Not found' }

export default function Compare() {
  const { state, ranked, nameOf, role } = useStore()
  const [ids, setIds] = useState(() => ranked.slice(0, 3).map((c) => c.id))
  const picked = ids.map((id) => ranked.find((c) => c.id === id)).filter(Boolean)
  if (ranked.length < 2) return <Empty title="Nothing to compare yet">Add at least two CVs to {role.title} in the <a href="#shortlist" className="text-blue font-semibold underline">Shortlist tab</a>.</Empty>
  const row = (label, cell) => <tr className="border-t border-line hover:bg-panel" key={label}><th scope="row" className="text-left font-semibold p-3 sticky left-0 bg-bg w-36 sm:w-48">{label}</th>{picked.map((c) => <td key={c.id} className="p-3 align-top">{cell(c)}</td>)}</tr>
  return <>
    <h1 className="text-3xl mb-4">Compare side by side</h1>
    <div className="flex flex-wrap gap-2 mb-6" role="group" aria-label="Candidates to compare, up to four">{ranked.map((c) => { const on = ids.includes(c.id); return <button key={c.id} aria-pressed={on} disabled={!on && picked.length >= 4} onClick={() => setIds(on ? ids.filter((i) => i !== c.id) : [...ids, c.id])} className={cx('btn', on ? 'bg-yellow text-pen' : 'btn-line')}>{nameOf(c)} <span className="tabular-nums font-normal">{c.score}</span></button> })}</div>
    {picked.length < 2 ? <p className="text-soft">Pick at least two candidates.</p> : <div className="overflow-x-auto"><table className="w-full border-collapse" style={{ minWidth: 160 + picked.length * 170 }}>
      <thead><tr><td className="sticky left-0 bg-bg" />{picked.map((c) => <th key={c.id} scope="col" className="text-left p-3 align-bottom"><span className="block text-xl leading-tight">{nameOf(c)}</span><span className="block text-5xl font-bold tracking-tighter tabular-nums my-1">{c.score}</span><Band band={c.band} /></th>)}</tr></thead>
      <tbody>
        {row('Points', (c) => <ScoreBar parts={c.result.parts} tall />)}
        {role.criteria.map((k) => row(k.label, (c) => { const r = c.result.criteria.find((x) => x.label === k.label); return <><span className={cx('inline-block rounded-sm px-1.5 font-semibold', r.status === 'missing' ? 'bg-pink text-pen' : r.status === 'shown' ? (k.kind === 'must' ? 'bg-yellow text-pen' : 'bg-mint text-pen') : 'border-b-4 ' + (k.kind === 'must' ? 'border-yellow' : 'border-mint'))}>{SAY[r.status]}</span>{r.status === 'shown' && <span className="block text-sm text-soft mt-1 line-clamp-2">{state.blind ? hideIdentity(r.evidence[0].line, c.result.cv) : r.evidence[0].line}</span>}</> }))}
        {row('Experience', (c) => `${c.result.cv.years} years`)}
        {row('Education', (c) => EDUCATION[c.result.cv.education.level] === 'Any' ? 'Not found' : EDUCATION[c.result.cv.education.level])}
        {row('To check', (c) => c.result.flags.map((f) => f.label).join(', ') || 'Nothing')}
        {row('Stage', (c) => stageName(c.stage))}
      </tbody></table></div>}
  </>
}
