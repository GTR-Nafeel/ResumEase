import { useState } from 'react'
import { ArrowLeft, Copy, Trash2, Flag, CalendarPlus } from 'lucide-react'
import { useStore, STAGES, cvEmail } from '../lib/store.jsx'
import { niceDate } from '../lib/schedule.js'
import { interviewQuestions } from '../lib/engine.js'
import { textSimilarity } from '../lib/engine.js'
import ResumePaper from '../components/ResumePaper.jsx'
import CriteriaList from '../components/CriteriaList.jsx'
import { Band, Dialog, Field, ScoreBar, Tabs, copy } from '../components/ui.jsx'

export default function CandidatePanel({ c, onBack }) {
  const { plan, role, nameOf, state, move, setCandidate, update, schedule } = useStore()
  const [tab, setTab] = useState('cv'), [adjust, setAdjust] = useState(false)
  const who = nameOf(c), slot = state.interviews.find((i) => i.candidateId === c.id)
  return <article className="lg:rounded-2xl bg-panel p-4 sm:p-6 lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto max-lg:min-h-dvh">
    <button className="btn btn-quiet lg:hidden -ml-3 mb-2 text-blue" onClick={onBack}><ArrowLeft size={18} aria-hidden="true" />Back to list</button>
    <div className="flex flex-wrap items-start gap-x-6 gap-y-3">
      <div className="mr-auto"><h2 className="text-3xl">{who}</h2><p className="mt-1.5 text-soft">{c.result.cv.years} years of experience{!state.blind && cvEmail(c) && <>, <span className="break-all">{cvEmail(c)}</span></>}</p>{state.server && !state.blind && <Contact c={c} />}</div>
      <div className="flex items-center gap-3"><span className="text-6xl font-bold tracking-tighter leading-none tabular-nums">{c.score}</span><div><Band band={c.band} /><button className="block text-blue font-semibold underline underline-offset-3 min-h-9" onClick={() => setAdjust(true)}>{c.override ? 'Edit your score' : 'Change score'}</button></div></div>
    </div>
    {c.override && <p className="mt-3 rounded-lg bg-raised px-3 py-2">You set this to {c.override.score}. The CV scored {c.result.score}. Reason: {c.override.reason}</p>}
    <div className="mt-4"><ScoreBar parts={c.result.parts} tall />
      <dl className="flex gap-1 mt-1.5 text-sm">{c.result.parts.map((p) => <div key={p.id} style={{ flex: `${p.max} 0 74px` }}><dt className="text-soft leading-tight">{p.label}</dt><dd className="font-semibold tabular-nums">{Math.round(p.points)} of {Math.round(p.max)}</dd></div>)}</dl></div>
    <p className="mt-3 text-sm text-soft">Wording similarity to the job post: <b className="text-ink">{textSimilarity(role.jd, c.text)}%</b>. For information only, because copying the post would raise it.</p>
    <div className="flex flex-wrap items-center gap-2 my-4">
      <label className="font-semibold inline-flex items-center gap-2">Stage<select className="field w-auto!" value={c.stage} onChange={(e) => move(c, e.target.value)}>{STAGES.map(([id, l]) => <option key={id} value={id}>{l}</option>)}</select></label>{c.score >= role.cutoff && !state.interviews.some((i) => i.candidateId === c.id) && <button className="btn btn-line" onClick={() => schedule(role, [c])}><CalendarPlus size={18} aria-hidden="true" />Book interview</button>}{slot && <span className="font-semibold">{niceDate(slot.date)}, {slot.start}</span>}
      <button className="btn btn-quiet ml-auto text-soft" onClick={() => update((s) => ({ candidates: s.candidates.filter((x) => x.id !== c.id), interviews: s.interviews.filter((i) => i.candidateId !== c.id) }), { say: `${who} removed`, log: { cid: c.id, who, what: 'CV removed', score: c.score } })}><Trash2 size={18} aria-hidden="true" />Remove</button>
    </div>
    <div className="border-b border-line mb-5"><Tabs label="Candidate" value={tab} onChange={setTab} items={[{ id: 'cv', label: 'Evidence' }, { id: 'flags', label: 'To check', count: c.result.flags.length }, { id: 'interview', label: 'Interview' }, { id: 'message', label: 'Message' }, { id: 'notes', label: 'Notes' }]} /></div>
    <div role="tabpanel">
      {tab === 'cv' && <Evidence c={c} />}
      {tab === 'flags' && <Flags c={c} />}
      {tab === 'interview' && (plan.drafts ? <Interview c={c} /> : <Locked />)}
      {tab === 'message' && (plan.drafts ? <Message c={c} who={who} /> : <Locked />)}
      {tab === 'notes' && <Field label="Notes" hint="Saved as you type."><textarea className="field min-h-40" value={c.notes} onChange={(e) => setCandidate(c.id, { notes: e.target.value })} /></Field>}
    </div>
    {adjust && <Adjust c={c} who={who} onClose={() => setAdjust(false)} />}
  </article>
}
/** The address used for this person. One read from a photo has to be confirmed before anything is sent to it. */
function Contact({ c }) {
  const { setCandidate } = useStore()
  const [edit, setEdit] = useState(false), [email, setEmail] = useState(c.email)
  const save = (e) => { e.preventDefault(); setCandidate(c.id, { email: email.trim(), emailChecked: true }, { say: 'Email address saved' }); setEdit(false) }
  return <div className="mt-1 flex flex-wrap items-center gap-x-4">{edit ? <form className="flex gap-2 my-2" onSubmit={save}><input type="email" required autoFocus className="field" aria-label="Email address" value={email} onChange={(e) => setEmail(e.target.value)} /><button className="btn btn-main">Save</button></form>
    : <>{!c.applicantId && <button className="font-semibold text-blue underline underline-offset-3 min-h-9" onClick={() => { setEmail(c.email); setEdit(true) }}>{!c.email ? 'Add an email' : c.emailChecked ? 'Change email' : 'Check this email'}</button>}{c.hasFile && <a className="font-semibold text-blue underline underline-offset-3 min-h-9 inline-flex items-center" href={`/api/cvs/${c.id}/file/`} download>Download original</a>}</>}</div>
}
function Evidence({ c }) {
  const { state } = useStore()
  const [focus, setFocus] = useState(null)
  return <div className="grid xl:grid-cols-[minmax(0,1fr)_250px] gap-5 items-start">
    <ResumePaper text={c.text} result={c.result} blind={state.blind} focus={focus} onFocus={setFocus} className="rounded-sm p-5 sm:p-8 shadow-md max-xl:order-2" />
    <div className="xl:sticky xl:top-0"><p className="text-sm text-soft mb-2">Point at a criterion to find it on the CV. A full stroke means they show it in their work, an underline means they only list it.</p><CriteriaList criteria={c.result.criteria} focus={focus} onFocus={setFocus} /></div>
  </div>
}
function Flags({ c }) {
  if (!c.result.flags.length) return <p>Nothing to check on this CV.</p>
  return <><p className="text-soft mb-4">These never change the score. They are here so a person can look.</p><ul className="grid gap-3">{c.result.flags.map((f) => <li key={f.id} className="rounded-xl bg-raised p-4 flex gap-3"><Flag size={20} className="shrink-0 mt-0.5 text-blue" aria-hidden="true" /><div><b>{f.label}</b><p>{f.detail}</p></div></li>)}</ul></>
}
function CopyButton({ text, children = 'Copy' }) {
  const { setToast } = useStore()
  return <button className="btn btn-main" onClick={async () => setToast({ text: (await copy(text)) ? 'Copied' : 'Copying is blocked in this browser. Select the text instead.' })}><Copy size={18} aria-hidden="true" />{children}</button>
}
function Locked() {
  return <div className="rounded-xl bg-raised p-6"><h3 className="text-xl mb-1">Part of the Standard plan</h3><p>Interview questions and message drafts come with Standard and Premium.</p><a href="#pricing" className="btn btn-main mt-4">See plans</a></div>
}
function Interview({ c }) {
  const { state } = useStore()
  const qs = interviewQuestions(c.result, state.blind)
  return <><p className="text-soft mb-4">Written from this CV: gaps first, then their strongest work.</p>
    <ol className="grid gap-3 mb-5">{qs.map((q, i) => <li key={i} className="rounded-xl bg-raised p-4"><p className="text-sm text-soft mb-1"><b className="text-ink">{q.about}</b> ({q.why.toLowerCase()})</p><p className="text-lg leading-snug">{q.text}</p></li>)}</ol>
    {qs.length > 0 ? <CopyButton text={qs.map((q, i) => `${i + 1}. ${q.text}`).join('\n\n')}>Copy questions</CopyButton> : <p>Add must-haves in the Criteria tab to get questions.</p>}</>
}
function Message({ c, who }) {
  const { role, state } = useStore()
  const first = state.blind ? who : c.name.split(' ')[0]
  const good = c.result.criteria.filter((x) => x.status === 'shown').slice(0, 2).map((x) => x.label).join(' and ')
  const gap = c.result.missing.slice(0, 2).join(' and ')
  const drafts = {
    invite: `Subject: Interview for ${role.title}\n\nHi ${first},\n\nThank you for applying. ${good ? `Your work with ${good} stood out, and we` : 'We'} would like to hear more about it.\n\nCould you join us for a 30-minute call this week or next? Send two or three times that suit you and we will confirm one.\n\n${role.postedBy}`,
    decline: `Subject: Your application for ${role.title}\n\nHi ${first},\n\nThank you for the time you put into applying. We will not be taking your application further for this role.\n\n${gap ? `The main reason is that this job relies on ${gap}, and we could not see it on your CV.` : 'We had several applicants whose recent work was closer to this role.'}${good ? ` Your experience with ${good} came across clearly.` : ''}\n\nIf we have missed something, reply and a person will look again.\n\n${role.postedBy}`,
  }
  const [kind, setKind] = useState(c.band.id === 'strong' || c.band.id === 'good' ? 'invite' : 'decline')
  const [edits, setEdits] = useState({})
  const text = edits[kind] ?? drafts[kind]
  return <div className="grid gap-3">
    <div className="flex gap-2">{[['invite', 'Invite to interview'], ['decline', 'Decline']].map(([id, l]) => <button key={id} aria-pressed={kind === id} className={`btn ${kind === id ? 'btn-pen dark:bg-tint' : 'btn-line'}`} onClick={() => setKind(id)}>{l}</button>)}</div>
    <textarea className="field min-h-80 leading-relaxed" aria-label="Message" value={text} onChange={(e) => setEdits({ ...edits, [kind]: e.target.value })} />
    <div className="flex flex-wrap items-center gap-3"><CopyButton text={text}>Copy message</CopyButton><p className="text-sm text-soft">{state.server ? 'To write it yourself, copy this into your own email.' : "This demo doesn't send email. Copy this into yours."}</p></div>
  </div>
}
function Adjust({ c, who, onClose }) {
  const { setCandidate } = useStore()
  const [score, setScore] = useState(c.score), [reason, setReason] = useState(c.override?.reason ?? '')
  return <Dialog title={`Change the score for ${who}`} onClose={onClose}><form className="grid gap-5" onSubmit={(e) => { e.preventDefault(); setCandidate(c.id, { override: { score, reason: reason.trim() } }, { say: 'Score changed', log: { cid: c.id, who, what: `Score changed from ${c.score} to ${score}: ${reason.trim()}`, score } }); onClose() }}>
    <Field label={`Your score: ${score}`}><input type="range" min="0" max="100" value={score} onChange={(e) => setScore(Number(e.target.value))} className="w-full h-11 accent-(--blue)" /></Field>
    <Field label="Reason" hint="Saved in the decision log, so others can see why."><textarea required className="field min-h-24" value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
    <div className="flex flex-wrap gap-2"><button className="btn btn-main" disabled={!reason.trim()}>Save score</button>{c.override && <button type="button" className="btn btn-line" onClick={() => { setCandidate(c.id, { override: null }, { say: 'Back to the CV score', log: { cid: c.id, who, what: `Score returned to ${c.result.score}`, score: c.result.score } }); onClose() }}>Use the CV score ({c.result.score})</button>}</div>
  </form></Dialog>
}
