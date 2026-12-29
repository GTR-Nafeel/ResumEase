import { cx } from './ui.jsx'
const SAY = { shown: 'Shown in work', listed: 'Listed only', missing: 'Not found' }

/** Criteria for one candidate. Point at one to find it on the CV. */
export default function CriteriaList({ criteria, focus, onFocus, short }) {
  return <ul className="grid gap-0.5">
    {criteria.map((c) => <li key={c.label}>
      <button type="button" onMouseEnter={() => onFocus(c.label)} onMouseLeave={() => onFocus(null)} onFocus={() => onFocus(c.label)} onBlur={() => onFocus(null)}
        onClick={() => document.querySelector('.hl.is-on')?.scrollIntoView({ block: 'center', behavior: 'smooth' })}
        className={cx('w-full min-h-11 flex items-center gap-3 px-2 rounded-lg text-left transition', focus === c.label && 'bg-tint')}>
        <span aria-hidden="true" className={cx('w-8 shrink-0 rounded-sm', c.status === 'missing' ? 'h-4 bg-pink' : c.kind === 'must' ? 'bg-yellow' : 'bg-mint', c.status === 'shown' ? 'h-4' : c.status === 'listed' && 'h-1.5')} />
        <span className="font-semibold">{c.label}</span><span className="ml-auto text-sm text-soft whitespace-nowrap">{short ? SAY[c.status].split(' ')[0] : SAY[c.status]}</span>
      </button></li>)}
  </ul>
}
