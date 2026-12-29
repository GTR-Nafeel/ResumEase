import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { ROLES, CANDIDATES } from './sample.js'
import { BLOGS, CATEGORIES, COMMENTS, DEMO_USERS, DEPARTMENTS, EMPLOYEES, SUBSCRIPTIONS, SAMPLE_RESUME } from './content.js'
import { scoreResume, bandFor, parseResume } from './engine.js'
import { emptyResume } from './resume.js'
import { planInterviews, niceDate, isoDay } from './schedule.js'
import { planOf } from './plans.js'
import { SERVER, call, changes } from './api.js'

const KEY = 'resumease-v3'
export const STAGES = [['new', 'New'], ['review', 'In review'], ['interview', 'Interview'], ['offer', 'Offer'], ['rejected', 'Not moving on']]
export const stageName = (id) => STAGES.find((s) => s[0] === id)?.[1] ?? id
const fresh = () => ({
  roles: ROLES, candidates: CANDIDATES, roleId: ROLES[0].id, blind: false, log: [],
  me: null, users: DEMO_USERS, interviews: [], outbox: [], messages: [], subscriptions: SUBSCRIPTIONS,
  departments: DEPARTMENTS, employees: EMPLOYEES, attendance: {}, categories: CATEGORIES, blogs: BLOGS, comments: COMMENTS,
  resume: SAMPLE_RESUME, trail: true, theme: 'auto',
})
/** With a server, only these stay in the browser. Everything else belongs to the account. */
const LOCAL = ['blind', 'trail', 'theme', 'roleId', 'cart', 'query']
const blank = () => ({ ...fresh(), roles: [], candidates: [], users: [], subscriptions: [], departments: [], employees: [], categories: [], blogs: [], comments: [], resume: emptyResume(), server: true, mail: false, ready: false })
const loadLocal = () => { const s = blank(); try { const o = JSON.parse(localStorage.getItem(`${KEY}-local`)) ?? {}; for (const k of [...LOCAL, 'resume']) if (o[k] !== undefined) s[k] = o[k] } catch { /* storage blocked */ } return s }
const load = () => { if (SERVER) return loadLocal(); try { const s = JSON.parse(localStorage.getItem(KEY)); if (s?.roles?.length) return { ...fresh(), ...s } } catch { /* storage blocked: start fresh */ } return fresh() }
export const uid = () => crypto.randomUUID?.() ?? '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16))
export const go = (hash) => { location.hash = hash }

const names = new Map()
export const cvName = (c) => { if (!names.has(c.text)) names.set(c.text, parseResume(c.text)); return names.get(c.text).name || c.file.replace(/\.\w+$/, '') }
export const cvEmail = (c) => { if (c.email !== undefined) return c.email; cvName(c); return names.get(c.text).email }
export const mail = (to, subject, body, kind, owner) => ({ id: uid(), at: new Date().toISOString(), to, subject, body, kind, owner })
export const scoreOf = (c, role) => (c.override ? c.override.score : scoreResume(c.text, role, new Date(c.addedAt)).score)

/** Work out interview slots for these people and the emails that go with them. Pure: returns the new pieces of state. */
function bookInterviews(s, role, people) {
  const { slots, left } = planInterviews(role.window, people.map((c) => c.id), role.id, s.interviews)
  const booked = new Map(slots.map((x) => [x.person, x]))
  return {
    count: slots.length, left: left.length,
    interviews: [...s.interviews, ...slots.map(({ person, ...slot }) => ({ id: uid(), candidateId: person, roleId: role.id, ...slot }))],
    candidates: s.candidates.map((c) => (booked.has(c.id) ? { ...c, stage: 'interview' } : c)),
    outbox: [...people.filter((c) => booked.has(c.id)).map((c) => { const x = booked.get(c.id); return mail(cvEmail(c) || 'No email on CV', `Interview for ${role.title}`, `Dear ${cvName(c)},\n\nYou have an interview for ${role.title}.\n\nDate: ${niceDate(x.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}\nTime: ${x.start} to ${x.end}\n\nIf the time does not suit you, reply and we will find another.\n\n${role.postedBy}`, 'Interview', role.owner) }), ...s.outbox],
  }
}

const NO_JOB = { id: '', title: '', jd: '', criteria: [], weights: {}, minYears: 0, education: 0, cutoff: 70, window: {}, postedBy: '' }

const Ctx = createContext(null)
export const useStore = () => useContext(Ctx)

export function StoreProvider({ children }) {
  const [state, setState] = useState(load)
  const [toast, setToast] = useState(null)
  const latest = useRef(state), roleRef = useRef(null)
  latest.current = state
  const [problem, setProblem] = useState(null)
  useEffect(() => { try { if (!SERVER) localStorage.setItem(KEY, JSON.stringify(state)); else localStorage.setItem(`${KEY}-local`, JSON.stringify(Object.fromEntries([...LOCAL, ...(state.me ? [] : ['resume'])].map((k) => [k, state[k]])))) } catch { /* private mode or full */ } }, [state])

  // ---- Keeping the server up to date. Edits show at once and are saved half a second later in one request.
  const saved = useRef(state), timer = useRef(0), busy = useRef(null)
  const kindOf = (s) => s.users.find((u) => u.id === s.me)?.kind
  /** Take fresh data from the server, keeping what belongs to this browser. */
  const accept = useCallback((data) => {
    const next = { ...latest.current, ...data, ready: true }
    saved.current = next; latest.current = next; setState(next); setProblem(null)
  }, [])
  const flush = useCallback(async () => {
    clearTimeout(timer.current)
    while (busy.current) await busy.current
    const target = latest.current, ops = changes(saved.current, target, kindOf(target))
    if (!ops.length) { saved.current = target; return true }
    busy.current = call('changes/', { ops }).then(() => { saved.current = target; return true }, async (e) => {
      if (e.offline) { setProblem('Not saved yet. Trying again.'); clearTimeout(timer.current); timer.current = setTimeout(() => flushRef.current(), 4000); return false }
      // The server said no: show what is really saved, and why
      try { accept((await call('me/')).state) } catch { /* keep the screen as it is */ }
      setToast({ text: e.message }); return false
    }).finally(() => { busy.current = null })
    const ok = await busy.current
    if (ok) { setProblem(null); if (changes(saved.current, latest.current, kindOf(latest.current)).length) return flushRef.current() }
    return ok
  }, [accept])
  const flushRef = useRef(flush)
  flushRef.current = flush
  const boot = useCallback(() => call('me/').then((r) => accept(r.state), (e) => setProblem(e.message)), [accept])
  useEffect(() => { if (SERVER) boot() }, [boot])
  useEffect(() => {
    if (!SERVER) return
    const warn = (e) => { if (busy.current || changes(saved.current, latest.current, kindOf(latest.current)).length) { flushRef.current(); e.preventDefault() } }
    addEventListener('beforeunload', warn)
    return () => removeEventListener('beforeunload', warn)
  }, [])
  /** Save what is pending, run one action on the server, and show the result. Returns its answer, or null after showing the reason. */
  const act = useCallback(async (path, body, { method, quiet } = {}) => {
    if (!(await flushRef.current())) return null
    try { const r = await call(path, body, method); if (r.state) accept(r.state); return r } catch (e) { if (quiet) throw e; setToast({ text: e.message }); return null }
  }, [accept])
  useEffect(() => { const r = document.documentElement; if (state.theme !== 'auto') r.dataset.theme = state.theme; else if (r.dataset.set) delete r.dataset.theme; r.dataset.set = state.theme === 'auto' ? '' : '1' }, [state.theme])
  useEffect(() => setToast(null), [state.blind, state.me]) // an old message could still show a name
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 6000); return () => clearTimeout(t) }, [toast])

  /** Change state. `say` shows a message with Undo; `log` records the decision. */
  const update = useCallback((patch, { say, log } = {}) => {
    const before = latest.current
    const next = { ...before, ...(typeof patch === 'function' ? patch(before) : patch) }
    if (log) next.log = [{ id: uid(), at: new Date().toISOString(), roleId: roleRef.current.id, ...log }, ...before.log].slice(0, 500)
    next.outbox = next.outbox.slice(0, 300)
    latest.current = next
    setState(next)
    if (SERVER) { clearTimeout(timer.current); timer.current = setTimeout(() => flushRef.current(), 500) }
    if (say) setToast({ text: say, undo: () => { latest.current = before; setState(before); setToast(null); if (SERVER) flushRef.current() } })
  }, [])

  const me = state.users.find((u) => u.id === state.me) ?? null
  const mine = useMemo(() => state.roles.filter((r) => r.owner === me?.id), [state.roles, me?.id]) // this company's jobs
  const role = mine.find((r) => r.id === state.roleId) ?? mine[0] ?? state.roles[0] ?? NO_JOB
  roleRef.current = role
  const plan = planOf(me?.plan)
  const ranked = useMemo(() => state.candidates.filter((c) => c.roleId === role.id).map((c) => {
    const result = scoreResume(c.text, role, new Date(c.addedAt))
    if (c.scanned) result.flags = [{ id: 'scan', label: 'Read from a photo or scan', detail: `Some letters may be misread. Compare it with the original${c.emailChecked === false ? ', and confirm the email address before anything is sent' : ''}.` }, ...result.flags]
    const score = c.override ? c.override.score : result.score
    return { ...c, result, score, band: bandFor(score), name: cvName(c) }
  }).sort((a, b) => b.score - a.score || a.result.missing.length - b.result.missing.length || a.name.localeCompare(b.name)), [state.candidates, role])
  // Blind labels follow the order CVs arrived, so they do not reveal the ranking or change with it.
  const labels = useMemo(() => { const n = {}; return new Map(state.candidates.map((c) => [c.id, `Candidate ${(n[c.roleId] = (n[c.roleId] ?? 0) + 1)}`])) }, [state.candidates])
  const nameOf = useCallback((c) => (state.blind ? labels.get(c.id) : cvName(c)), [state.blind, labels])
  /** Name for a log entry. In blind review a stored name is never shown. */
  const nameInLog = (l) => { const c = state.candidates.find((x) => x.id === l.cid); return c ? nameOf(c) : state.blind ? 'Removed candidate' : l.who }

  const setCandidate = useCallback((id, patch, opts) => update((s) => ({ candidates: s.candidates.map((c) => (c.id === id ? { ...c, ...patch } : c)) }), opts), [update])
  const setRole = useCallback((patch, opts) => update((s) => ({ roles: s.roles.map((r) => (r.id === roleRef.current.id ? { ...r, ...patch } : r)) }), opts), [update])
  const move = useCallback((c, stage) => {
    if (c.stage === stage) return
    const who = cvName(c)
    setCandidate(c.id, { stage }, { say: `${nameOf(c)} moved to ${stageName(stage)}`, log: { cid: c.id, who, what: `Moved from ${stageName(c.stage)} to ${stageName(stage)}`, score: c.score } })
  }, [nameOf, setCandidate])

  /** Book people into the next free slots of a job. */
  const schedule = async (target, people) => {
    if (SERVER) { const r = await act(`jobs/${target.id}/schedule/`, { candidates: people.map((c) => c.id) }); if (r) setToast({ text: `${r.booked} ${r.booked > 1 ? 'interviews' : 'interview'} booked${latest.current.mail ? ' and emailed' : ''}${r.left ? `, ${r.left} did not fit` : ''}${r.quiet ? `. ${r.quiet} without a confirmed email` : ''}` }); return }
    const r = bookInterviews(latest.current, target, people)
    if (!r.count) return setToast({ text: 'No free slots. Widen the interview dates or the daily limit for this job.' })
    const { count, left, ...patch } = r
    update(patch, { say: `${count} ${count > 1 ? 'interviews' : 'interview'} booked${left ? `, ${left} did not fit` : ''}` })
  }
  /** Someone applies through the job portal. Returns the application's id. */
  const apply = async (job, text, file) => {
    if (SERVER) { const f = new FormData(); if (file instanceof File) f.append('file', file); else f.append('text', text); return (await act(`jobs/${job.id}/apply/`, f, { quiet: true })).id }
    const s = latest.current, c = { id: uid(), roleId: job.id, stage: 'new', text, file, addedAt: isoDay(), notes: '', override: null, applicantId: s.me }
    const score = scoreOf(c, job), passed = score >= job.cutoff, who = s.users.find((u) => u.id === s.me)
    let next = { ...s, candidates: [...s.candidates, c], outbox: [mail(who.email, `Your application for ${job.title}`, passed
      ? `Dear ${who.name},\n\nYour application has been shortlisted. Your CV matched the job at ${score}%.\n\n${job.postedBy}`
      : `Dear ${who.name},\n\nThank you for applying. Your CV matched the job at ${score}%, below the ${job.cutoff}% needed for automatic shortlisting. A person can still review it.\n\n${job.postedBy}`, 'Application', job.owner), ...s.outbox] }
    if (passed && job.autoSchedule) { const { count, left, ...patch } = bookInterviews(next, job, [c]); next = { ...next, ...patch } }
    update(next)
    return c.id
  }
  /** Server accounts. These throw, so the form can show the reason beside the button. */
  const logIn = (email, password) => act('sign-in/', { email, password }, { quiet: true })
  const register = async (f) => { const draft = latest.current.resume; await act('sign-up/', f, { quiet: true }); if (f.kind === 'applicant' && draft.name) update({ resume: draft }) }
  const signIn = (id) => update((s) => ({ me: id, users: s.users.map((u) => (u.id === id ? { ...u, last: new Date().toISOString() } : u)) }))
  const signUp = ({ name, email, kind }) => {
    const u = { id: uid(), name, email, kind, joined: new Date().toISOString(), last: new Date().toISOString(), ...(kind === 'company' ? { plan: 'trial' } : {}) }
    update((s) => ({ me: u.id, users: [...s.users, u], outbox: [mail(email, 'Welcome to ResumEase', `Hi ${name},\n\nYour account is ready. ${kind === 'company' ? 'Post a job and add CVs to see your first shortlist.' : 'Build your resume, then apply for a job in a couple of clicks.'}\n\nResumEase`, 'Account'), ...s.outbox] }))
  }
  const signOut = async () => { if (SERVER) { if (await act('sign-out/', {})) { latest.current = { ...latest.current, resume: emptyResume() }; setState(latest.current); saved.current = latest.current } } else update({ me: null }); go('home') }
  const reset = () => update({ ...fresh(), me: latest.current.me }, { say: 'Sample data restored' })

  const value = { act, latest: () => latest.current, accept, flush, logIn, register, problem, boot, state, update, me, mine, role, plan, ranked, nameOf, nameInLog, setCandidate, setRole, move, schedule, apply, signIn, signUp, signOut, toast, setToast, reset }
  return <Ctx value={value}>{children}</Ctx>
}
