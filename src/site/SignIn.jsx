import { useState } from 'react'
import { UserRound, Building2, Newspaper, ShieldCheck } from 'lucide-react'
import { useStore, go } from '../lib/store.jsx'
import { homeOf } from './SiteLayout.jsx'
import { SERVER } from '../lib/api.js'
import ServerSignIn from './ServerSignIn.jsx'
import Robot from '../components/Robot.jsx'
import { Field, Tabs } from '../components/ui.jsx'

const DEMO = [['u-applicant', UserRound, 'Applicant', 'Build a resume, apply, see results'], ['u-company', Building2, 'Company', 'Jobs, shortlists, interviews, staff'], ['u-publisher', Newspaper, 'Publisher', 'Write and manage blogs'], ['u-admin', ShieldCheck, 'Site admin', 'Users, companies, subscriptions']]
export const KIND = { applicant: 'an applicant', company: 'a company', publisher: 'a publisher', admin: 'the site admin' }

/** `need` keeps the visitor on the page they asked for: once they sign in with that kind of account, it opens. */
export default function SignIn(props) { return SERVER ? <ServerSignIn {...props} /> : <DemoSignIn {...props} /> }
function DemoSignIn({ need }) {
  const { me, state, signIn, signUp } = useStore()
  const [tab, setTab] = useState('in'), [email, setEmail] = useState(''), [error, setError] = useState(''), [f, setF] = useState({ name: '', email: '', kind: need === 'company' ? 'company' : 'applicant' })
  const enter = (kind) => { if (!need || need !== kind) go(homeOf[kind][0]) }
  const taken = state.users.some((u) => u.email.toLowerCase() === f.email.trim().toLowerCase())
  const list = need ? DEMO.filter(([id]) => state.users.find((u) => u.id === id)?.kind === need) : DEMO.filter(([id]) => state.users.some((u) => u.id === id))
  return <div className="bg-visor text-white"><div className="wrap py-12 sm:py-16 grid lg:grid-cols-[1fr_minmax(0,460px)] gap-10 items-start">
    <div><div className="flex items-center gap-5 mb-6"><Robot className="w-24 shrink-0" /><h1 className="text-4xl sm:text-5xl">{need ? `Sign in as ${KIND[need]}` : 'Welcome to ResumEase'}</h1></div>
      {me && need && <p className="mb-4">You are signed in as {me.name}, which can't open this page.</p>}
      <h2 className="text-xl mb-3">Try it with a sample account</h2>
      <div className="grid sm:grid-cols-2 gap-3">{list.map(([id, Icon, t, d]) => { const u = state.users.find((x) => x.id === id); return <button key={id} onClick={() => { signIn(id); enter(u.kind) }} style={{ '--pen-color': 'var(--mint)' }} className="mark-card text-left rounded-2xl bg-pen p-5 [--soft:#a9c3cf]"><Icon size={28} aria-hidden="true" /><b className="block text-xl mt-3">{t}</b><span className="text-soft">{d}</span></button> })}</div></div>
    <div className="rounded-2xl bg-bg text-ink p-6"><Tabs label="Account" value={tab} onChange={setTab} items={[{ id: 'in', label: 'Log in' }, { id: 'up', label: 'Sign up' }]} />
      {tab === 'in' ? <form className="grid gap-4 pt-5" onSubmit={(e) => { e.preventDefault(); const u = state.users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase()); if (!u) return setError('No account uses that email. Check it, or sign up.'); signIn(u.id); enter(u.kind) }}>
        <Field label="Email"><input required type="email" className="field" value={email} onChange={(e) => { setEmail(e.target.value); setError('') }} /></Field>{error && <p role="alert" className="rounded-lg bg-pink text-pen px-3 py-2">{error}</p>}<button className="btn btn-main">Log in</button></form>
        : <form className="grid gap-4 pt-5" onSubmit={(e) => { e.preventDefault(); if (taken) return; signUp({ name: f.name.trim(), email: f.email.trim(), kind: f.kind }); enter(f.kind) }}>
          <Field label={f.kind === 'company' ? 'Company name' : 'Full name'}><input required className="field" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field><Field label="Email" hint={taken ? 'That email already has an account. Log in instead.' : ''}><input required type="email" className="field" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
          <label className="flex items-center gap-3 min-h-11"><input type="checkbox" className="size-5 accent-(--blue)" checked={f.kind === 'company'} onChange={(e) => setF({ ...f, kind: e.target.checked ? 'company' : 'applicant' })} />Register as a company</label><button className="btn btn-main" disabled={taken}>Sign up</button></form>}
      <p className="text-sm text-soft mt-5">Accounts live in this browser only. There is no server yet, so there is no password to set.</p></div></div></div>
}
