import { useMemo } from 'react'
import { mergeRanges, redactions } from '../lib/engine.js'

const PEN = { must: 'var(--yellow)', nice: 'var(--mint)' }

/** The CV as printed, with highlighter over the evidence and black bars over identity. */
export default function ResumePaper({ text, result, blind, focus, onFocus, draw, className = '' }) {
  const pieces = useMemo(() => {
    const hidden = blind ? redactions(text, result.cv) : []
    const marks = []
    for (const c of result.criteria) for (const e of c.evidence) marks.push({ start: e.start, end: e.end, id: c.label, kind: c.kind, shown: e.shown })
    // Overlapping marks: the earlier, longer one wins. Anything hidden always wins over a mark.
    marks.sort((a, b) => a.start - b.start || b.end - a.end)
    const clean = []
    for (const m of marks) if (m.start >= (clean.at(-1)?.end ?? 0) && !hidden.some((h) => h.start < m.end && m.start < h.end)) clean.push(m)
    const all = [...mergeRanges(hidden).map((h) => ({ ...h, hidden: true })), ...clean].sort((a, b) => a.start - b.start)
    const heads = result.cv.lines.filter((l) => l.heading).map((l) => ({ start: l.start, end: l.start + l.text.length }))
    const nameLine = result.cv.lines.find((l) => l.text.trim())
    const bold = nameLine ? [{ start: nameLine.start, end: nameLine.start + nameLine.text.length, name: true }, ...heads] : heads
    const out = []
    let at = 0
    const plain = (to) => {
      while (at < to) {
        const b = bold.find((x) => x.end > at && x.start < to)
        if (!b) { out.push({ t: text.slice(at, to) }); at = to }
        else if (b.start > at) { out.push({ t: text.slice(at, b.start) }); at = b.start }
        else { const e = Math.min(b.end, to); out.push({ t: text.slice(at, e), bold: b.name ? 'name' : 'head' }); at = e }
      }
    }
    for (const a of all) { plain(a.start); out.push({ t: text.slice(a.start, a.end), ...a }); at = a.end }
    plain(text.length)
    return out
  }, [text, result, blind])

  return <div className={`paper ${focus ? 'has-focus' : ''} ${className}`}>
    {pieces.map((p, i) => p.hidden ? <span key={i} className="redacted" aria-label="hidden">{p.t.replace(/\S/g, '█')}</span>
      : p.id ? <mark key={i} title={`${p.id}: ${p.shown ? 'shown in their work' : 'listed only'}`} onMouseEnter={onFocus && (() => onFocus(p.id))} onMouseLeave={onFocus && (() => onFocus(null))}
          className={`hl ${draw ? 'draw' : ''} ${p.shown ? '' : 'is-listed'} ${focus === p.id ? 'is-on' : ''}`} style={{ '--pen-color': PEN[p.kind], animationDelay: draw ? `${200 + i * 28}ms` : undefined }}>{p.t}</mark>
      : p.bold ? <b key={i} className={p.bold === 'name' ? 'text-2xl leading-tight font-semibold' : 'font-semibold text-lg'}>{p.t}</b>
      : <span key={i}>{p.t}</span>)}
  </div>
}
