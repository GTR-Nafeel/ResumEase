import { useState } from 'react'
import { Target, Eye, Map, HeartHandshake, Cpu, Compass } from 'lucide-react'
import { useStore, uid, go, mail } from '../lib/store.jsx'
import { PLANS, planOf } from '../lib/plans.js'
import { PageHead } from './SiteLayout.jsx'
import { SearchBox } from './Home.jsx'
import { JobCard } from './Jobs.jsx'
import { BlogCard } from './Blogs.jsx'
import SignIn from './SignIn.jsx'
import Robot from '../components/Robot.jsx'
import { Empty, Field, Switch } from '../components/ui.jsx'

const VALUES = [[Target, 'Our mission', 'Make hiring simpler and more personal for the people doing it and the people going through it.', 'var(--yellow)'], [Eye, 'Our vision', 'Career growth anyone can reach, where talent and opportunity find each other easily.', 'var(--mint)'], [Map, 'Our plan', 'Keep improving the job portal, resume builder and interview blogs as the job market changes.', 'var(--pink)'], [HeartHandshake, 'Our care', 'A site that is easy to use, support that answers, and respect for both sides of the table.', 'var(--mint)']]
const TEAM = ['Hadia Shahid', 'Muhammad Nafeel', 'Muhammad Zeeshan', 'Tahir Shafique']
export function About() {
  return <><section className="bg-pen text-white"><div className="wrap py-14 sm:py-20 grid md:grid-cols-[1fr_260px] gap-10 items-center"><div><h1 className="text-4xl sm:text-6xl mb-5">Your partner in professional success</h1><p className="text-lg text-white/85 max-w-2xl">Sending resumes, tracking applications and matching people to jobs takes too long and still goes wrong. ResumEase brings the job portal, resume builder, interview blogs and shortlisting together, so candidates apply with confidence and HR gets its time back.</p></div><Robot className="w-52 mx-auto" /></div></section>
    <section className="wrap py-16"><div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">{VALUES.map(([Icon, t, d, pen]) => <article key={t} tabIndex={-1} style={{ '--pen-color': pen }} className="mark-card rounded-2xl border-2 border-line p-6"><Icon size={32} strokeWidth={1.6} aria-hidden="true" /><h2 className="text-xl mt-5 mb-2">{t}</h2><p className="text-soft">{d}</p></article>)}</div></section>
    <section className="bg-panel"><div className="wrap py-16 grid lg:grid-cols-2 gap-10"><div className="flex gap-5"><Cpu size={36} className="shrink-0 text-blue" aria-hidden="true" /><div><h2 className="text-2xl mb-2">Technology that explains itself</h2><p>Every match shows which words on the CV earned the points. The same CV always gets the same score.</p></div></div><div className="flex gap-5"><Compass size={36} className="shrink-0 text-blue" aria-hidden="true" /><div><h2 className="text-2xl mb-2">Career support that fits you</h2><p>After you apply, you see what was missing and how to improve it, with blogs to help you prepare.</p></div></div></div></section>
    <section className="wrap py-16"><h2 className="text-3xl sm:text-4xl mb-6">The team</h2><ul className="grid grid-cols-2 lg:grid-cols-4 gap-4">{TEAM.map((n) => <li key={n} className="lift rounded-2xl bg-visor text-white p-6"><span className="size-14 rounded-full bg-mint text-pen grid place-items-center text-xl font-bold mb-4">{n.split(' ').map((x) => x[0]).join('')}</span><b className="text-lg leading-tight block">{n}</b></li>)}</ul></section></>
}
export function SearchResults() {
  const { state } = useStore()
  const q = state.query ?? '', has = (t) => q && t.toLowerCase().includes(q.toLowerCase())
  const jobs = state.roles.filter((j) => has(`${j.title} ${j.jd} ${j.postedBy}`)), blogs = state.blogs.filter((b) => has(`${b.title} ${b.summary} ${b.body}`))
  return <><PageHead title={q ? `Results for “${q}”` : 'Search'}><SearchBox key={q} initial={q} /></PageHead><div className="wrap py-10 grid gap-10">{!jobs.length && !blogs.length && <Empty title={q ? 'Nothing found' : 'What are you looking for?'}>Try a job title such as designer, or a topic such as interview.</Empty>}
    {jobs.length > 0 && <section><h2 className="text-2xl mb-4">Jobs</h2><div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">{jobs.map((j) => <JobCard key={j.id} job={j} />)}</div></section>}{blogs.length > 0 && <section><h2 className="text-2xl mb-4">Blogs</h2><div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">{blogs.map((b) => <BlogCard key={b.id} b={b} />)}</div></section>}</div></>
}
export function Checkout() {
  const { state, me, act, update } = useStore()
  const [cart, setCart] = useState(state.cart ?? { plan: 'standard', yearly: false }), [done, setDone] = useState(false)
  if (me?.kind !== 'company') return <SignIn need="company" />
  const p = planOf(cart.plan), amount = cart.yearly ? p.year : p.month
  if (done) return <><PageHead title={`You're on ${p.name}`}>Your new limits are active. Nothing was charged: payment isn't connected in this version.</PageHead><div className="wrap py-10"><a className="btn btn-main" href="#shortlist">Go to your dashboard</a></div></>
  return <><PageHead title="Checkout" /><form className="wrap py-10 max-w-3xl! grid gap-6" onSubmit={async (e) => { e.preventDefault(); if (state.server) { if (await act('subscribe/', cart)) setDone(true); return } update((s) => ({ users: s.users.map((u) => (u.id === me.id ? { ...u, plan: p.id } : u)), subscriptions: [{ id: uid(), company: me.name, plan: p.id, yearly: cart.yearly, at: new Date().toISOString() }, ...s.subscriptions], outbox: [mail(me.email, `Your ResumEase plan: ${p.name}`, `Hi ${me.name},\n\nYou are now on the ${p.name} plan (${cart.yearly ? 'yearly' : 'monthly'}).\n\nThis is a preview, so nothing was charged.`, 'Billing', me.id), ...s.outbox] })); setDone(true) }}>
    <Field label="Email"><input className="field" readOnly value={me.email} /></Field><Field label="Plan"><select className="field" value={cart.plan} onChange={(e) => setCart({ plan: e.target.value, yearly: cart.yearly && e.target.value !== 'trial' })}>{PLANS.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>{p.month > 0 && <Switch checked={cart.yearly} onChange={(yearly) => setCart({ ...cart, yearly })}>Pay yearly (2 months free)</Switch>}
    <div className="rounded-2xl bg-pen text-white p-6 flex justify-between items-end"><span className="text-lg">{p.name}, {p.month ? (cart.yearly ? '1 year' : '1 month') : '1 month free'}</span><b className="text-5xl tabular-nums leading-none">${amount}</b></div><p className="text-soft">Payment isn't connected yet, so there is no card to enter and nothing is charged.</p><button className="btn btn-main justify-self-start">Activate {p.name}</button></form></>
}
export function NotFound({ title = 'This page has flown off' }) {
  return <div className="wrap py-20 grid justify-items-center text-center gap-5"><div className="bg-pen rounded-full p-9 w-52"><Robot /></div><h1 className="text-4xl">{title}</h1><p className="text-lg text-soft">The link may be old, or it belongs to another account.</p><div className="flex gap-2"><button className="btn btn-main" onClick={() => go('home')}>Go home</button><a className="btn btn-line" href="#jobs">See jobs</a></div></div>
}
