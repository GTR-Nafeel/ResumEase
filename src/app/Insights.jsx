import { useStore, STAGES } from '../lib/store.jsx'
import { BANDS } from '../lib/engine.js'
import { Empty, BAND_COLOR } from '../components/ui.jsx'

export default function Insights() {
  const { ranked, role } = useStore()
  if (!ranked.length) return <Empty title="No numbers yet">Add CVs to {role.title} and this page fills in.</Empty>
  const n = ranked.length
  const skills = role.criteria.map((k) => { const s = ranked.map((c) => c.result.criteria.find((x) => x.label === k.label).status); return { ...k, shown: s.filter((x) => x === 'shown').length, listed: s.filter((x) => x === 'listed').length } }).sort((a, b) => a.shown + a.listed / 2 - b.shown - b.listed / 2)
  const rare = skills.filter((s) => s.kind === 'must')[0]
  const sorted = ranked.map((c) => c.score).sort((a, b) => a - b)
  const median = Math.round((sorted[Math.floor((n - 1) / 2)] + sorted[Math.ceil((n - 1) / 2)]) / 2)
  return <div className="grid gap-10">
    <h1 className="text-3xl sm:text-4xl max-w-3xl">{rare ? `Hardest must-have to find: ${rare.label}. ${rare.shown} of ${n} show it in their work` : `${n} CVs for ${role.title}`}</h1>
    <dl className="grid grid-cols-2 lg:grid-cols-4 gap-3">{[['CVs', n], ['Median score', median], ['Meet the cut-off', ranked.filter((c) => c.score >= role.cutoff).length], ['Have every must-have', ranked.filter((c) => !c.result.missing.length).length]].map(([l, v]) => <div key={l} className="mark-card rounded-2xl bg-panel p-5"><dt className="text-soft">{l}</dt><dd className="text-5xl font-bold tracking-tighter tabular-nums">{v}</dd></div>)}</dl>
    <div className="grid lg:grid-cols-[1.4fr_1fr] gap-12">
      <section><h2 className="text-2xl mb-1">Skills across the pool</h2><p className="text-soft mb-4">Scarcest first. <span className="inline-block size-3 bg-blue rounded-sm mx-1" />Shown in work <span className="inline-block size-3 bg-blue/35 rounded-sm mx-1" />Listed only</p>
        <ul className="grid gap-2.5">{skills.map((s) => <li key={s.label} className="grid grid-cols-[8.5rem_1fr_4rem] items-center gap-3"><span className={s.kind === 'must' ? 'font-semibold' : 'text-soft'}>{s.label}</span><span className="h-6 bg-panel rounded flex overflow-hidden"><span className="bg-blue" style={{ width: `${(s.shown / n) * 100}%` }} /><span className="bg-blue/35" style={{ width: `${(s.listed / n) * 100}%` }} /></span><span className="tabular-nums text-right">{s.shown + s.listed} of {n}</span></li>)}</ul></section>
      <div className="grid gap-10 content-start"><Bars title="Scores" rows={BANDS.map((b) => [b.label, ranked.filter((c) => c.band.id === b.id).length, BAND_COLOR[b.id]])} n={n} /><Bars title="Stages" rows={STAGES.map(([id, l]) => [l, ranked.filter((c) => c.stage === id).length, 'bg-blue'])} n={n} /></div>
    </div>
  </div>
}
function Bars({ title, rows, n }) {
  return <section><h2 className="text-2xl mb-4">{title}</h2><ul className="grid gap-2.5">{rows.map(([l, v, color]) => <li key={l} className="grid grid-cols-[8rem_1fr_2rem] items-center gap-3"><span>{l}</span><span className="h-6 bg-panel rounded overflow-hidden"><span className={`block h-full ${color}`} style={{ width: `${(v / n) * 100}%` }} /></span><span className="tabular-nums text-right">{v}</span></li>)}</ul></section>
}
