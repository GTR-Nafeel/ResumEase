import { useState } from 'react'
import { Search, Users, FileText, ClipboardCheck, MessagesSquare, Handshake, Rocket, BriefcaseBusiness, FilePenLine, Newspaper, Check, Send } from 'lucide-react'
import { ROLES, CANDIDATES } from '../lib/sample.js'
import { scoreResume } from '../lib/engine.js'
import { PLANS } from '../lib/plans.js'
import { useStore, uid, go, mail } from '../lib/store.jsx'
import Robot from '../components/Robot.jsx'
import ResumePaper from '../components/ResumePaper.jsx'
import CriteriaList from '../components/CriteriaList.jsx'
import { Field, ScoreBar, Switch, cx } from '../components/ui.jsx'

export function SearchBox({ initial = '' }) {
  const { update } = useStore()
  const [q, setQ] = useState(initial)
  return <form role="search" className="flex bg-white rounded-xl p-1.5 max-w-xl shadow-lg" onSubmit={(e) => { e.preventDefault(); update({ query: q.trim() }); go('search') }}>
    <input className="grow bg-transparent text-pen px-3 min-h-11 text-base placeholder:text-[#5b7584]" aria-label="Search jobs and blogs" placeholder="Search jobs and blogs" value={q} onChange={(e) => setQ(e.target.value)} /><button className="btn btn-main" aria-label="Search"><Search size={20} /><span className="max-sm:hidden">Search</span></button></form>
}
export default function Home() { return <><Hero /><Process /><About /><Services /><Shortlisting /><Pricing /><Contact /></> }

/** A sheet of paper with a few marked lines, held up behind the robot. */
function Sheet({ score, className, lines, tone }) {
  return <div className={cx('absolute bg-[#cfe6f1] rounded-md p-4 w-[46%] aspect-[3/4] shadow-2xl transition-transform duration-500', className)}><div className="flex justify-between items-start mb-4"><span className="size-8 rounded-full bg-teal" /><b className="text-2xl text-pen leading-none tabular-nums">{score}%</b></div>{lines.map((w, i) => <span key={i} className="block h-2 rounded-sm mb-2.5" style={{ width: `${w}%`, background: i % 3 === 1 ? tone : '#f4fafc' }} />)}</div>
}
function Hero() {
  return <section className="bg-pen text-white overflow-hidden"><div className="wrap grid lg:grid-cols-2 gap-10 items-center py-14 lg:py-20">
    <div><h1 className="text-[clamp(2.6rem,6vw,4.6rem)] leading-[1.02]!">Where Career Takes Flight</h1>
      <p className="text-lg sm:text-xl text-white/85 mt-5 mb-8 max-w-lg">Build a resume, find a job and prepare for the interview. Hiring? Shortlist every CV and book the interviews in the same place.</p>
      <SearchBox /><div className="flex flex-wrap gap-3 mt-5"><a href="#resume-builder" className="btn border-2 border-mint hover:bg-mint hover:text-pen">Build a resume</a><a href="#shortlist" className="btn border-2 border-mint hover:bg-mint hover:text-pen">Shortlist CVs</a></div></div>
    <div className="group relative mx-auto w-full max-w-[520px] aspect-square">
      <Sheet score={97} tone="var(--yellow)" lines={[70, 95, 82, 60, 90, 74, 88]} className="left-0 top-[4%] -rotate-12 group-hover:-rotate-16" />
      <Sheet score={43} tone="var(--pink)" lines={[62, 80, 93, 71, 55, 84, 66]} className="right-0 top-[2%] rotate-12 group-hover:rotate-16" />
      <div className="absolute inset-x-[13%] bottom-0"><Robot className="w-full drop-shadow-2xl" /></div></div>
  </div></section>
}
const STEPS = [[Users, 'Applicant', 'Someone finds your job'], [FileText, 'Resume', 'They upload or build a CV'], [ClipboardCheck, 'Recruitment', 'The CV is matched and ranked'], [MessagesSquare, 'Interview', 'A slot is booked for them'], [Handshake, 'Hiring', 'You choose who joins'], [Rocket, 'Career', 'A new start for them']]
function Process() {
  return <section id="process" className="wrap py-16 sm:py-24"><h2 className="text-4xl sm:text-5xl mb-10">From application to career</h2>
    <ol className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">{STEPS.map(([Icon, t, d], i) => <li key={t} className="card lift group relative"><span className="size-14 grid place-items-center rounded-full bg-pen text-white transition group-hover:bg-orange group-hover:text-pen"><Icon size={26} aria-hidden="true" /></span><h3 className="text-lg mt-4 mb-1">{i + 1}. {t}</h3><p className="text-soft text-[15px]">{d}</p></li>)}</ol></section>
}
function About() {
  return <section className="bg-panel"><div className="wrap py-16 sm:py-20 grid md:grid-cols-[auto_1fr] gap-10 items-center"><div className="bg-pen rounded-3xl p-10 w-56 mx-auto"><Robot /></div>
    <div><h2 className="text-4xl sm:text-5xl mb-4">One place for both sides of hiring</h2><p className="text-lg max-w-2xl mb-6">ResumEase is for HR professionals and candidates alike. It joins a job portal, a resume builder and interview preparation with automatic shortlisting, so nobody has to jump between websites.</p><a href="#about" className="btn btn-pen">About ResumEase</a></div></div></section>
}
const SERVICES = [[BriefcaseBusiness, 'Job search', 'Browse open jobs by type and see how well your CV fits before you apply.', 'jobs', 'Find a job', 'var(--mint)'], [FilePenLine, 'Resume builder', 'Fill in three short steps, watch the page take shape and download a PDF.', 'resume-builder', 'Build a resume', 'var(--yellow)'], [Newspaper, 'Interview blogs', 'Short, practical posts on interviews, CVs and finding work.', 'blogs', 'Read the blogs', 'var(--pink)'], [ClipboardCheck, 'Recruitment process', 'Upload a stack of CVs, get a ranked shortlist and book the interviews.', 'shortlist', 'Start shortlisting', 'var(--mint)']]
function Services() {
  return <section id="services" className="wrap py-16 sm:py-24"><h2 className="text-4xl sm:text-5xl mb-10">Our services</h2><div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">{SERVICES.map(([Icon, t, d, href, cta, pen]) => <a key={t} href={`#${href}`} style={{ '--pen-color': pen }} className="mark-card group rounded-2xl border-2 border-line p-6 min-h-72 flex flex-col"><Icon size={34} strokeWidth={1.6} aria-hidden="true" /><h3 className="text-2xl mt-6 mb-2">{t}</h3><p className="text-soft">{d}</p><span className="mt-auto pt-5 font-semibold text-blue underline underline-offset-4">{cta}</span></a>)}</div></section>
}
const DEMO = ['hira-siddiqui', 'sofia-marin', 'tom-whitfield'].map((id) => CANDIDATES.find((c) => c.id === id)).map((c) => ({ ...c, result: scoreResume(c.text, ROLES[0], new Date(c.addedAt)) }))
function Shortlisting() {
  const [i, setI] = useState(0), [blind, setBlind] = useState(false), [focus, setFocus] = useState(null)
  const c = DEMO[i], passed = c.result.score >= ROLES[0].cutoff
  return <section className="bg-visor text-white"><div className="wrap py-16 sm:py-24 grid lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] gap-10">
    <div><h2 className="text-4xl sm:text-5xl mb-5">Shortlisting that shows its work</h2><p className="text-lg text-white/85">Skills count for 40%, experience for 30% and education for 30%. At 70% or more, a candidate is shortlisted. Every point is highlighted on the CV, so you can check it.</p>
      <ul className="grid gap-2.5 my-6">{['The same CV always gets the same score', 'Names and schools can be hidden', 'You can change any score and say why'].map((t) => <li key={t} className="flex gap-2.5"><Check className="text-yellow shrink-0" aria-hidden="true" />{t}</li>)}</ul><a href="#shortlist" className="btn btn-main">Try it with your CVs</a></div>
    <div><div className="flex flex-wrap items-center gap-2 mb-3">{DEMO.map((d, n) => <button key={d.id} aria-pressed={n === i} onClick={() => setI(n)} className={cx('btn', n === i ? 'bg-yellow text-pen' : 'bg-white/12 hover:bg-white/25')}>{blind ? `Candidate ${n + 1}` : d.result.cv.name}</button>)}<span className="ml-auto [--soft:#7f9fae] [--blue:#ffd340] [--bg:#0d2735]"><Switch checked={blind} onChange={setBlind}>Hide names</Switch></span></div>
      <div className="grid sm:grid-cols-[minmax(0,1fr)_240px] items-start"><div className="h-[400px] sm:h-[500px] overflow-y-auto bg-white rounded-l-md" tabIndex={0} aria-label="Sample CV"><ResumePaper key={c.id} draw text={c.text} result={c.result} blind={blind} focus={focus} onFocus={setFocus} className="p-5 sm:p-7 text-[15px]!" /></div>
        <div className="bg-pen p-4 sm:mt-8 [--soft:#a9c3cf] [--ink:#fff] [--tint:#1c4a5e] [--line:#33566a] [--blue:#ff923c]"><p className="text-6xl font-bold tracking-tight leading-none tabular-nums">{c.result.score}%</p><p className={cx('inline-block rounded px-2 py-0.5 my-3 font-semibold text-pen', passed ? 'bg-mint' : 'bg-pink')}>{passed ? 'Shortlisted' : 'Not shortlisted'}</p><ScoreBar parts={c.result.parts} /><div className="mt-3 -mx-2"><CriteriaList criteria={c.result.criteria.slice(0, 6)} short focus={focus} onFocus={setFocus} /></div></div></div>
      <p className="text-sm text-white/80 mt-3">Invented CVs, scored live. Point at a skill to find it.</p></div></div></section>
}
function Pricing() {
  const [yearly, setYearly] = useState(false)
  const { update } = useStore()
  return <section id="pricing" className="wrap py-16 sm:py-24"><div className="flex flex-wrap items-end justify-between gap-5 mb-10"><div><h2 className="text-4xl sm:text-5xl">Pricing plan</h2><p className="text-lg text-soft mt-3">Free for job seekers. Companies pick a plan.</p></div>
    <div role="group" aria-label="Billing" className="inline-flex p-1 rounded-xl bg-panel">{[[false, 'Monthly'], [true, 'Yearly, 2 months free']].map(([v, l]) => <button key={l} aria-pressed={yearly === v} onClick={() => setYearly(v)} className={cx('btn', yearly === v ? 'bg-pen text-white dark:bg-blue dark:text-on-blue' : 'text-soft hover:text-ink')}>{l}</button>)}</div></div>
    <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4 items-start">{PLANS.map((p) => <article key={p.id} className={cx('lift rounded-2xl p-6 grid gap-5', p.best ? 'bg-pen text-white [--soft:#a9c3cf] [--blue:#ffd340] xl:-mt-3 xl:pb-9' : 'bg-panel')}><h3 className="text-xl">{p.name}</h3>
      <p className="flex items-end gap-2"><span className="text-5xl font-bold tracking-tight leading-none tabular-nums">${yearly ? p.year : p.month}</span><span className="text-soft">{p.month ? (yearly ? 'a year' : 'a month') : 'for 1 month'}</span></p>
      <a href="#checkout" onClick={() => update({ cart: { plan: p.id, yearly: yearly && p.month > 0 } })} className={cx('btn', p.best ? 'btn-main' : 'btn-line')}>{p.month ? 'Subscribe' : 'Start free trial'}</a>
      <ul className="grid gap-2.5 text-[15px]">{p.points.map((t) => <li key={t} className="flex gap-2.5"><Check size={20} className="shrink-0 text-blue" aria-hidden="true" />{t}</li>)}</ul></article>)}</div></section>
}
function Contact() {
  const { state, act, update, me } = useStore()
  const [f, setF] = useState({ name: me?.name ?? '', email: me?.email ?? '', text: '' }), [sent, setSent] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  return <section id="contact" className="bg-panel"><div className="wrap py-16 sm:py-24 grid lg:grid-cols-2 gap-10 items-center"><div className="flex items-center gap-6"><div className="bg-pen rounded-3xl p-6 w-36 shrink-0 max-sm:hidden"><Robot /></div><div><h2 className="text-4xl sm:text-5xl mb-3">Contact us</h2><p className="text-lg">A question about hiring, your account or a plan? Write to us here or at <span className="font-semibold">resumease@gmail.com</span>.</p></div></div>
    {sent ? <div className="card bg-raised! p-8!"><h3 className="text-2xl mb-2">Message {state.server ? 'received' : 'saved'}</h3><p className="mb-5">{state.server ? `We'll reply to ${f.email}.` : "The site admin can read it in their dashboard. This demo doesn't send email."}</p><button className="btn btn-line" onClick={() => { setSent(false); setF({ ...f, text: '' }) }}>Write another</button></div>
      : <form className="grid gap-4 rounded-2xl bg-raised p-6" onSubmit={async (e) => { e.preventDefault(); if (state.server) { if (await act('contact/', f)) setSent(true); return } update((s) => ({ messages: [{ id: uid(), at: new Date().toISOString(), ...f }, ...s.messages], outbox: [mail('resumease@gmail.com', 'New contact form message', `Name: ${f.name}\nEmail: ${f.email}\n\n${f.text}`, 'Contact'), ...s.outbox] })); setSent(true) }}>
        <div className="grid sm:grid-cols-2 gap-4"><Field label="Name"><input required className="field" value={f.name} onChange={set('name')} /></Field><Field label="Email"><input required type="email" className="field" value={f.email} onChange={set('email')} /></Field></div><Field label="Message"><textarea required className="field min-h-32" value={f.text} onChange={set('text')} /></Field><button className="btn btn-main justify-self-start"><Send size={18} aria-hidden="true" />Send message</button></form>}
  </div></section>
}
