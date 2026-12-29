import { useState } from 'react'
import { useStore, STAGES } from '../lib/store.jsx'
import { ScoreBar, cx } from '../components/ui.jsx'

export default function Pipeline() {
  const { ranked, nameOf, move } = useStore()
  const [over, setOver] = useState(null)
  return <><h1 className="text-3xl mb-1">Pipeline</h1><p className="text-soft mb-5">Drag a card, or use the menu on it. Only you move people between stages.</p>
    <div className="flex gap-3 overflow-x-auto pb-4 -mx-4 px-4 sm:mx-0 sm:px-0 snap-x">{STAGES.map(([id, label]) => { const list = ranked.filter((c) => c.stage === id); return <section key={id} aria-label={label} onDragOver={(e) => { e.preventDefault(); setOver(id) }} onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget) && setOver(null)} onDrop={(e) => { setOver(null); const c = ranked.find((x) => x.id === e.dataTransfer.getData('text/plain')); if (c) move(c, id) }}
      className={cx('shrink-0 grow basis-60 min-h-72 rounded-2xl p-3 transition snap-start', over === id ? 'bg-mint text-pen' : 'bg-panel')}>
      <h2 className="text-lg flex justify-between mb-3 px-1">{label}<span className="tabular-nums font-normal">{list.length}</span></h2>
      <ul className="grid gap-2">{list.map((c) => <li key={c.id} draggable onDragStart={(e) => { e.dataTransfer.setData('text/plain', c.id); e.dataTransfer.effectAllowed = 'move' }} className="rounded-xl bg-raised text-ink border-2 border-transparent hover:border-blue p-3 grid gap-2 cursor-grab active:cursor-grabbing transition">
        <div className="flex justify-between gap-2 items-baseline"><b className="leading-tight">{nameOf(c)}</b><span className="text-2xl font-bold tabular-nums">{c.score}</span></div><ScoreBar parts={c.result.parts} />
        <select className="field" aria-label={`Stage for ${nameOf(c)}`} value={c.stage} onChange={(e) => move(c, e.target.value)}>{STAGES.map(([i, l]) => <option key={i} value={i}>{l}</option>)}</select></li>)}</ul>
      {!list.length && <p className="text-sm px-1 opacity-70">Nobody here.</p>}</section> })}</div></>
}
