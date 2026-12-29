import { useEffect, useId, useRef } from 'react'
import { X } from 'lucide-react'
import logoWhite from '../assets/logo-white.png'
import logoNavy from '../assets/logo-navy.png'

export const cx = (...c) => c.filter(Boolean).join(' ')
export const BAND_COLOR = { strong: 'bg-mint', good: 'bg-yellow', partial: 'bg-tint text-ink!', low: 'bg-pink' }

/** The original logo. `white` is for navy backgrounds. */
export function Logo({ white, className = 'h-12' }) {
  return <img src={white ? logoWhite : logoNavy} alt="ResumEase, AI powered HR assistant" className={cx('w-auto', className)} />
}
export function Wave({ children = 'ResumEase', className }) {
  return <span className={cx('wave', className)}><span aria-hidden="true">{children}</span><span>{children}</span></span>
}
/** Full-screen loader while files are read. */
export function Loader({ text }) {
  return <div role="status" className="fixed inset-0 z-40 grid place-content-center justify-items-center gap-3 bg-pen/92 text-white"><Wave className="text-5xl sm:text-7xl" /><p>{text}</p></div>
}
export function Band({ band }) {
  return <span className={cx('inline-block rounded px-2 py-0.5 text-sm font-semibold text-pen whitespace-nowrap', BAND_COLOR[band.id])}>{band.label}</span>
}
/** Shows where the points came from: each block is what a part could earn, the fill is what it did. */
export function ScoreBar({ parts, tall }) {
  return <div className={cx('flex gap-1 w-full', tall ? 'h-4' : 'h-2')} role="img" aria-label={parts.map((p) => `${p.label} ${Math.round(p.points)} of ${Math.round(p.max)}`).join(', ')}>
    {parts.map((p) => <span key={p.id} className="rounded-sm bg-line overflow-hidden" style={{ flex: `${p.max} 0 0` }}><span className="block h-full bg-blue transition-[width] duration-300" style={{ width: `${(p.points / p.max) * 100}%` }} /></span>)}
  </div>
}
export function Switch({ checked, onChange, children }) {
  return <label className="inline-flex items-center gap-2.5 min-h-11 font-semibold select-none">
    <input type="checkbox" role="switch" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    <span className="w-11 h-6 shrink-0 rounded-full bg-soft p-0.5 transition peer-checked:bg-blue peer-focus-visible:outline-3 peer-focus-visible:outline-blue peer-focus-visible:outline-offset-2 *:transition peer-checked:*:translate-x-5"><span className="block size-5 rounded-full bg-bg" /></span>
    {children}
  </label>
}
export function Tabs({ items, value, onChange, label }) {
  const move = (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (!step) return
    e.preventDefault()
    const i = (items.findIndex((t) => t.id === value) + step + items.length) % items.length
    onChange(items[i].id); e.currentTarget.children[i].focus()
  }
  return <div role="tablist" aria-label={label} onKeyDown={move} className="flex gap-1 overflow-x-auto [scrollbar-width:none] -mx-1 px-1">
    {items.map((t) => <button key={t.id} role="tab" aria-selected={t.id === value} tabIndex={t.id === value ? 0 : -1} onClick={() => onChange(t.id)}
      className={cx('shrink-0 inline-flex items-center gap-2 min-h-11 px-3 font-semibold border-b-4 transition -outline-offset-3!', t.id === value ? 'border-blue text-ink' : 'border-transparent text-soft hover:text-ink hover:border-yellow')}>
      {t.icon && <t.icon size={18} aria-hidden="true" />}{t.label}{t.count !== undefined && <span className="text-sm text-soft tabular-nums">{t.count}</span>}
    </button>)}
  </div>
}
export function Dialog({ title, onClose, children, wide }) {
  const ref = useRef(null), id = useId()
  useEffect(() => { const d = ref.current; d.showModal(); return () => d.close() }, [])
  return <dialog ref={ref} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose() }} onMouseDown={(e) => e.target === ref.current && onClose()}
    className={cx('w-[calc(100%-2rem)] max-h-[90dvh] rounded-2xl bg-bg text-ink p-0 backdrop:bg-[#0d2735]/60', wide ? 'max-w-3xl' : 'max-w-xl')}>
    <div className="p-5 sm:p-7">
      <div className="flex items-start justify-between gap-4 mb-5"><h2 id={id} className="text-2xl pt-1.5">{title}</h2><button className="btn btn-quiet px-3 -mr-2" onClick={onClose} aria-label="Close"><X size={20} /></button></div>
      {children}
    </div>
  </dialog>
}
export function Field({ label, hint, children }) {
  return <label className="block"><span className="block font-semibold mb-1.5">{label}</span>{children}{hint && <span className="block text-sm text-soft mt-1.5">{hint}</span>}</label>
}
export function Empty({ title, children }) {
  return <div className="rounded-2xl bg-panel p-8 sm:p-12 text-center"><h3 className="text-xl mb-2">{title}</h3><div className="text-soft max-w-md mx-auto">{children}</div></div>
}
export const copy = async (text) => {
  try { await navigator.clipboard.writeText(text); return true } catch {
    const t = Object.assign(document.createElement('textarea'), { value: text }); (document.querySelector('dialog[open]') ?? document.body).append(t); t.select()
    let ok = false; try { ok = document.execCommand('copy') } catch { /* not available */ } t.remove(); return ok
  }
}
