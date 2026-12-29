import { useEffect, useState } from 'react'
import { Search, Flag, FileSpreadsheet, UserRound, CalendarPlus, Mail, Trash2 } from 'lucide-react'
import { useStore, stageName, STAGES, mail, cvName, cvEmail } from '../lib/store.jsx'
import { saveExcel } from '../lib/files.js'
import { Band, Empty, ScoreBar, cx } from '../components/ui.jsx'
import AddResumes from './AddResumes.jsx'
import CandidatePanel from './CandidatePanel.jsx'

export default function Shortlist() {
  const { act, ranked, role, nameOf, state, setToast, update, schedule } = useStore()
  const [picked, setPicked] = useState([])
  const [open, setOpen] = useState(ranked[0]?.id), [q, setQ] = useState(''), [stage, setStage] = useState('all'), [only, setOnly] = useState(false)
  const [mobile, setMobile] = useState(false) // on a phone the CV covers the list
  useEffect(() => { document.body.style.overflow = mobile && innerWidth < 1024 ? 'hidden' : ''; return () => { document.body.style.overflow = '' } }, [mobile])
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  const list = ranked.filter((c) => (stage === 'all' || c.stage === stage) && (!only || c.score >= role.cutoff) && words.every((w) => (nameOf(c) + ' ' + (state.blind ? '' : c.text)).toLowerCase().includes(w)))
  const current = ranked.find((c) => c.id === open) ?? ranked[0]
  const above = ranked.filter((c) => c.score >= role.cutoff).length
  const chosen = ranked.filter((c) => picked.includes(c.id))
  const pick = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  const sendResult = async () => {
    if (state.server) { const r = await act(`jobs/${role.id}/results/`, { candidates: picked }); if (r) { setToast({ text: `${r.sent} ${r.sent > 1 ? 'emails' : 'email'} ${state.mail ? 'sent' : 'saved in the outbox'}${r.skipped ? `. ${r.skipped} skipped: no confirmed address` : ''}` }); setPicked([]) } return }
    update((s) => ({ outbox: [...chosen.map((c) => { const i = s.interviews.find((x) => x.candidateId === c.id), ok = c.score >= role.cutoff; return mail(cvEmail(c) || 'No email on CV', `Your application for ${role.title}`, `Dear ${cvName(c)},\n\n${ok ? 'You have been shortlisted' : 'Thank you for applying. We are not taking your application further'} for ${role.title}.${i ? `\n\nYour interview is on ${i.date}, ${i.start} to ${i.end}.` : ''}\n\n${role.postedBy}`, 'Result', role.owner) }), ...s.outbox] }), { say: `${chosen.length} ${chosen.length > 1 ? 'emails' : 'email'} prepared in the outbox` }); setPicked([]) }
  const excel = async () => setToast({ text: (await saveExcel(`${role.title} shortlist.xlsx`, rows())) ? 'Shortlist saved as Excel' : 'The download was not allowed here' })
  const rows = () => [['Rank', 'Candidate', 'Score', 'Match', 'Adjusted by a person', 'Stage', 'Experience (years)', 'Missing must-haves', ...(state.blind ? [] : ['Email']), 'Notes'],
    ...list.map((c) => [ranked.indexOf(c) + 1, nameOf(c), c.score, c.band.label, c.override ? c.override.reason : '', stageName(c.stage), c.result.cv.years, c.result.missing.join('; '), ...(state.blind ? [] : [cvEmail(c)]), c.notes])]

  return <div className="grid lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] gap-6 items-start">
    <div className="grid gap-4">
      <h1 className="text-3xl">{ranked.length ? `${above} of ${ranked.length} ${above === 1 ? 'meets' : 'meet'} the ${role.cutoff}% shortlist mark` : 'No CVs yet'}</h1>
      <AddResumes onAdded={setOpen} />
      {ranked.length > 0 && <>
        <div className="flex gap-2">
          <div className="relative grow"><Search size={18} className="absolute left-3 top-3.5 text-soft" aria-hidden="true" /><input className="field pl-10!" placeholder={state.blind ? 'Search by number' : 'Search CVs'} aria-label="Search CVs" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <select className="field w-auto!" aria-label="Stage" value={stage} onChange={(e) => setStage(e.target.value)}><option value="all">All stages</option>{STAGES.map(([id, l]) => <option key={id} value={id}>{l}</option>)}</select>
        </div>
        <label className="flex items-center gap-2.5 min-h-9"><input type="checkbox" className="size-5 accent-(--blue)" checked={only} onChange={(e) => setOnly(e.target.checked)} />Only show {role.cutoff} and above</label>
        <div className="flex flex-wrap items-center gap-2"><button className="btn btn-line" onClick={() => setPicked(chosen.length ? [] : list.filter((c) => c.score >= role.cutoff).map((c) => c.id))}>{chosen.length ? `Clear ${chosen.length} selected` : 'Select shortlisted'}</button>{chosen.length > 0 && <><button className="btn btn-main" onClick={() => { schedule(role, chosen.filter((c) => !state.interviews.some((i) => i.candidateId === c.id))); setPicked([]) }}><CalendarPlus size={18} />Book interviews</button><button className="btn btn-line px-3" title="Email results" aria-label="Email results" onClick={sendResult}><Mail size={18} /></button><button className="btn btn-line px-3" title="Delete selected" aria-label="Delete selected" onClick={() => { update((s) => ({ candidates: s.candidates.filter((c) => !picked.includes(c.id)), interviews: s.interviews.filter((i) => !picked.includes(i.candidateId)) }), { say: `${chosen.length} removed` }); setPicked([]) }}><Trash2 size={18} /></button></>}</div>
        <ol className="grid gap-2">{list.map((c) => <li key={c.id} className="relative"><input type="checkbox" aria-label={`Select ${nameOf(c)}`} className="absolute left-4 bottom-4 size-6 accent-(--blue) z-1 cursor-pointer" checked={picked.includes(c.id)} onChange={() => pick(c.id)} />
          <button onClick={() => { setOpen(c.id); setMobile(true) }} aria-current={current?.id === c.id ? 'true' : undefined}
            className={cx('w-full text-left rounded-xl border-2 p-3.5 pb-4 min-h-28 grid grid-cols-[3.75rem_1fr] gap-x-3 transition hover:border-blue', current?.id === c.id ? 'border-blue bg-tint' : 'border-line bg-raised')}>
            <span className="text-3xl font-bold tabular-nums tracking-tight leading-none">{c.score}<span className="text-lg">%</span></span>
            <span className="grid gap-2">
              <span className="flex items-start justify-between gap-2"><b className="text-lg leading-tight">{nameOf(c)}</b><Band band={c.band} /></span>
              <ScoreBar parts={c.result.parts} />
              <span className="flex flex-wrap gap-x-3 text-sm text-soft">
                <span>{c.result.missing.length ? `Missing ${c.result.missing.slice(0, 2).join(', ')}${c.result.missing.length > 2 ? ` and ${c.result.missing.length - 2} more` : ''}` : 'All must-haves found'}</span>
                {c.override && <span className="inline-flex items-center gap-1"><UserRound size={14} aria-hidden="true" />Adjusted by you</span>}
                {c.result.flags.length > 0 && <span className="inline-flex items-center gap-1"><Flag size={14} aria-hidden="true" />{c.result.flags.length} to check</span>}
              </span>
            </span>
          </button></li>)}</ol>
        {!list.length && <p className="text-soft">Nothing matches. <button className="font-semibold text-blue underline" onClick={() => { setQ(''); setStage('all'); setOnly(false) }}>Clear filters</button></p>}
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-line" onClick={excel}><FileSpreadsheet size={18} aria-hidden="true" />Export to Excel</button>
        </div>
      </>}
    </div>
    {current ? <div className={cx('lg:block lg:sticky lg:top-4', mobile ? 'max-lg:fixed max-lg:inset-0 max-lg:z-30 max-lg:bg-bg max-lg:overflow-y-auto' : 'max-lg:hidden')}><CandidatePanel key={current.id} c={current} onBack={() => setMobile(false)} /></div>
      : <Empty title="Add your first CVs">They will be ranked against the criteria for {role.title}. You can check those in the <a className="text-blue font-semibold underline" href="#criteria">Criteria tab</a> first.</Empty>}
  </div>
}
