import { useState } from 'react'
import { Eye, EyeOff, MailCheck, UserRound, Building2, Newspaper } from 'lucide-react'
import { useStore, go } from '../lib/store.jsx'
import { homeOf } from './SiteLayout.jsx'
import { KIND } from './SignIn.jsx'
import Robot from '../components/Robot.jsx'
import { Field, Tabs } from '../components/ui.jsx'

export function Password({ label = 'Password', hint, value, onChange, fresh }) {
  const [show, setShow] = useState(false)
  return <Field label={label} hint={hint}><span className="relative block"><input required type={show ? 'text' : 'password'} minLength={fresh ? 8 : undefined} maxLength={128} autoComplete={fresh ? 'new-password' : 'current-password'} className="field pr-12!" value={value} onChange={(e) => onChange(e.target.value)} />
    <button type="button" className="absolute right-0 top-0 size-11 grid place-items-center text-soft hover:text-blue" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}>{show ? <EyeOff size={20} /> : <Eye size={20} />}</button></span></Field>
}
/** A form that talks to the server: shows it is working, and the reason if it fails. */
export function useSend() {
  const [busy, setBusy] = useState(false), [error, setError] = useState('')
  const send = (fn) => async (e) => { e?.preventDefault(); if (busy) return; setBusy(true); setError(''); try { await fn() } catch (x) { setError(x.message) } finally { setBusy(false) } }
  return { busy, send, setError, note: error && <p role="alert" className="rounded-lg bg-pink text-pen px-3 py-2">{error}</p> }
}
const FOR = [[UserRound, 'Looking for work', 'Build a resume, apply, and see your match straight away.'], [Building2, 'Hiring', 'Post jobs, shortlist CVs and book interviews.'], [Newspaper, 'Writing', 'Publishers join by invitation from a company.']]

export default function ServerSignIn({ need }) {
  const { me, logIn, register, act } = useStore()
  const [tab, setTab] = useState('in'), [f, setF] = useState({ name: '', email: '', password: '', kind: need === 'company' ? 'company' : 'applicant' }), [sent, setSent] = useState(false)
  const { busy, send, note, setError } = useSend()
  const set = (k) => (e) => setF({ ...f, [k]: e.target ? e.target.value : e })
  const land = (r) => { const s = r?.state, u = s?.users.find((x) => x.id === s.me); if (u && u.kind !== need) go(homeOf[u.kind][0]) }
  const email = <Field label="Email"><input required type="email" autoComplete="email" className="field" value={f.email} onChange={set('email')} /></Field>
  return <div className="bg-visor text-white"><div className="wrap py-12 sm:py-16 grid lg:grid-cols-[1fr_minmax(0,460px)] gap-10 items-start">
    <div><div className="flex items-center gap-5 mb-6"><Robot className="w-24 shrink-0" /><h1 className="text-4xl sm:text-5xl">{need ? `Sign in as ${KIND[need]}` : 'Welcome to ResumEase'}</h1></div>{me && need && <p className="mb-4">You are signed in as {me.name}, which can't open this page.</p>}
      <ul className="grid gap-5 mt-8">{FOR.map(([I, t, d]) => <li key={t} className="flex gap-4"><I size={28} className="text-yellow shrink-0" aria-hidden="true" /><div><b className="text-xl">{t}</b><p className="text-white/85">{d}</p></div></li>)}</ul></div>
    <div className="rounded-2xl bg-bg text-ink p-6">
      {tab === 'forgot' ? <div className="grid gap-4"><h2 className="text-2xl">Reset your password</h2>{sent ? <p className="flex gap-3"><MailCheck className="shrink-0 text-blue" />{sent === 'mail' ? `If ${f.email} has an account, a link is on its way. It works for two days.` : 'This server cannot send email yet. Ask the site admin to reset your password.'}</p>
          : <form className="grid gap-4" onSubmit={send(async () => { const r = await act('forgot/', { email: f.email }, { quiet: true }); setSent(r.mail ? 'mail' : 'off') })}><p>Enter your email and we'll send a link to choose a new one.</p>{email}{note}<button className="btn btn-main" disabled={busy}>Send link</button></form>}
          <button className="font-semibold text-blue underline underline-offset-4 min-h-11 justify-self-start" onClick={() => { setTab('in'); setSent(false); setError('') }}>Back to log in</button></div>
        : <><Tabs label="Account" value={tab} onChange={(t) => { setTab(t); setError('') }} items={[{ id: 'in', label: 'Log in' }, { id: 'up', label: 'Sign up' }]} />
          {tab === 'in' ? <form className="grid gap-4 pt-5" onSubmit={send(async () => land(await logIn(f.email, f.password)))}>{email}<Password value={f.password} onChange={set('password')} />{note}<button className="btn btn-main" disabled={busy}>{busy ? 'Logging in' : 'Log in'}</button><button type="button" className="font-semibold text-blue underline underline-offset-4 min-h-11 justify-self-start" onClick={() => { setTab('forgot'); setError('') }}>Forgot your password?</button></form>
            : <form className="grid gap-4 pt-5" onSubmit={send(async () => { await register(f); if (need !== f.kind) go(homeOf[f.kind][0]) })}><Field label={f.kind === 'company' ? 'Company name' : 'Full name'}><input required maxLength={120} autoComplete={f.kind === 'company' ? 'organization' : 'name'} className="field" value={f.name} onChange={set('name')} /></Field>{email}<Password fresh value={f.password} onChange={set('password')} hint="At least 8 characters, and not a common one." />
              <label className="flex items-center gap-3 min-h-11"><input type="checkbox" className="size-5 accent-(--blue)" checked={f.kind === 'company'} onChange={(e) => setF({ ...f, kind: e.target.checked ? 'company' : 'applicant' })} />Register as a company</label>{note}<button className="btn btn-main" disabled={busy}>{busy ? 'Creating your account' : 'Sign up'}</button></form>}</>}
    </div></div></div>
}
/** Opened from links in emails: #reset-<user>-<token> and #verify-<user>-<token>. */
export function ResetPassword({ id }) {
  const { act } = useStore(), [password, setPassword] = useState(''), { busy, send, note } = useSend()
  const [uid, ...rest] = id.split('-')
  return <div className="wrap py-16 max-w-md!"><h1 className="text-3xl mb-6">Choose a password</h1><form className="grid gap-4" onSubmit={send(async () => { const r = await act('reset/', { uid, token: rest.join('-'), password }, { quiet: true }); go(homeOf[r.state.users.find((u) => u.id === r.state.me).kind][0]) })}><Password fresh label="New password" hint="At least 8 characters, and not a common one." value={password} onChange={setPassword} />{note}<button className="btn btn-main" disabled={busy}>Save and log in</button></form></div>
}
export function VerifyEmail({ id }) {
  const { act } = useStore(), [done, setDone] = useState(false), { busy, send, note } = useSend()
  const [uid, ...rest] = id.split('-')
  return <div className="wrap py-16 max-w-md! grid gap-5"><h1 className="text-3xl">{done ? 'Email confirmed' : 'Confirm your email'}</h1>{done ? <a className="btn btn-main" href="#home">Continue</a> : <>{note}<button className="btn btn-main" disabled={busy} onClick={send(async () => { await act('verify/', { uid, token: rest.join('-') }, { quiet: true }); setDone(true) })}>Confirm my email</button></>}</div>
}
/** Shown until a new account has confirmed its address. */
export function VerifyBar() {
  const { me, state, act, setToast } = useStore()
  if (!state.server || !state.mail || !me || me.verified) return null
  return <div className="bg-yellow text-pen"><div className="wrap py-2 flex flex-wrap items-center gap-x-4"><span>Confirm your email: we sent a link to <b>{me.email}</b>.</span><button className="font-semibold underline underline-offset-4 min-h-9" onClick={async () => { if (await act('verify-again/', {})) setToast({ text: 'A new link is on its way' }) }}>Send it again</button></div></div>
}
