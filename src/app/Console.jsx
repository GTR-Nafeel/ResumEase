import { useEffect, useRef, useState } from 'react'
import { ListOrdered, SlidersHorizontal, Columns3, KanbanSquare, Scale, ChartNoAxesColumn, CalendarClock, BriefcaseBusiness, Newspaper, Building2, CalendarCheck2, Mail, Settings as Cog, LogOut, Menu, X, Tags, LayoutDashboard, ExternalLink } from 'lucide-react'
import { useStore } from '../lib/store.jsx'
import { Empty, Logo, Switch, cx } from '../components/ui.jsx'
import Toast from '../components/Toast.jsx'
import { VerifyBar } from '../site/ServerSignIn.jsx'
import SignIn from '../site/SignIn.jsx'
import SiteLayout from '../site/SiteLayout.jsx'
import Shortlist from './Shortlist.jsx'
import Criteria from './Criteria.jsx'
import Compare from './Compare.jsx'
import Pipeline from './Pipeline.jsx'
import Fairness from './Fairness.jsx'
import Insights from './Insights.jsx'
import Interviews from './Interviews.jsx'
import JobsAdmin from './JobsAdmin.jsx'
import { Departments, Attendance, Publishers, Outbox } from './People.jsx'
import { Posts, PostEditor, Categories } from '../publisher/Publisher.jsx'
import Admin from '../admin/Admin.jsx'
import SettingsDialog from './SettingsDialog.jsx'

const HIRING = [
  { id: 'shortlist', label: 'Shortlist', icon: ListOrdered, View: Shortlist }, { id: 'criteria', label: 'Criteria', icon: SlidersHorizontal, View: Criteria },
  { id: 'compare', label: 'Compare', icon: Columns3, View: Compare }, { id: 'pipeline', label: 'Pipeline', icon: KanbanSquare, View: Pipeline },
  { id: 'fairness', label: 'Fairness', icon: Scale, View: Fairness }, { id: 'insights', label: 'Insights', icon: ChartNoAxesColumn, View: Insights },
].map((s) => ({ ...s, kind: 'company', hiring: true }))
const COMPANY = [
  { id: 'manage-jobs', label: 'Jobs', icon: BriefcaseBusiness, View: JobsAdmin }, { id: 'interviews', label: 'Interviews', icon: CalendarClock, View: Interviews },
  { id: 'departments', label: 'Departments', icon: Building2, View: Departments }, { id: 'attendance', label: 'Attendance', icon: CalendarCheck2, View: Attendance },
  { id: 'publishers', label: 'Publishers', icon: Newspaper, View: Publishers }, { id: 'outbox', label: 'Outbox', icon: Mail, View: Outbox },
].map((s) => ({ ...s, kind: 'company' }))
const PUBLISHER = [{ id: 'posts', label: 'Blogs', icon: Newspaper, View: Posts }, { id: 'categories', label: 'Categories', icon: Tags, View: Categories }].map((s) => ({ ...s, kind: 'publisher' }))
export const SCREENS = [...HIRING, ...COMPANY, ...PUBLISHER, { id: 'post', kind: 'publisher', View: PostEditor, hidden: true }, { id: 'admin', label: 'Dashboard', icon: LayoutDashboard, kind: 'admin', View: Admin }]

export default function Console({ screen, hash }) {
  const { me, signOut } = useStore()
  const [open, setOpen] = useState(false), [settings, setSettings] = useState(false)
  if (me?.kind !== screen.kind) return <SiteLayout><SignIn need={screen.kind} /></SiteLayout>
  const items = screen.kind === 'company' ? [{ ...HIRING[0], label: 'Recruitment hub', active: screen.hiring }, ...COMPANY] : SCREENS.filter((s) => s.kind === screen.kind && !s.hidden)
  const { View } = screen
  return <div className="min-h-dvh lg:grid lg:grid-cols-[236px_minmax(0,1fr)]">
    <aside className="bg-pen text-white lg:sticky lg:top-0 lg:h-dvh flex flex-col lg:overflow-y-auto">
      <div className="flex items-center justify-between p-4"><a href="#home" className="rounded-md"><Logo white className="h-13" /></a><button className="btn lg:hidden px-3 hover:bg-white/10" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button></div>
      <div className={cx('grow flex flex-col px-3 pb-4', !open && 'max-lg:hidden')}><nav aria-label="Dashboard" className="grid gap-1">{items.map((s) => { const on = s.active ?? (s.id === screen.id || (s.id === 'posts' && screen.id === 'post')); return <a key={s.id} href={`#${s.id}`} onClick={() => setOpen(false)} aria-current={on ? 'page' : undefined} className={cx('min-h-11 flex items-center gap-3 px-3 rounded-lg font-medium transition', on ? 'bg-white text-pen' : 'text-white/85 hover:bg-visor hover:text-white hover:translate-x-1')}><s.icon size={20} aria-hidden="true" />{s.label}</a> })}</nav>
        <div className="mt-auto pt-6 grid gap-1"><p className="px-3 font-semibold truncate">{me.name}</p><a href="#home" className="min-h-11 flex items-center gap-3 px-3 rounded-lg text-white/85 hover:bg-visor"><ExternalLink size={20} aria-hidden="true" />View site</a><button className="min-h-11 flex items-center gap-3 px-3 rounded-lg text-white/85 hover:bg-visor" onClick={() => setSettings(true)}><Cog size={20} aria-hidden="true" />Settings</button><button className="min-h-11 flex items-center gap-3 px-3 rounded-lg text-white/85 hover:bg-visor" onClick={signOut}><LogOut size={20} aria-hidden="true" />Log out</button></div></div></aside>
    <main className="pb-20"><VerifyBar />{screen.hiring ? <Hiring tab={screen.id}><View /></Hiring> : <div className="wrap pt-8"><View key={hash} id={hash.replace(/^post-/, '')} /></div>}</main>
    {settings && <SettingsDialog onClose={() => setSettings(false)} />}<Toast /></div>
}
function Hiring({ tab, children }) {
  const { state, update, role, mine } = useStore()
  const nav = useRef(null)
  useEffect(() => { const a = nav.current?.querySelector('[aria-current]'); if (a) nav.current.scrollLeft = a.offsetLeft - (nav.current.clientWidth - a.offsetWidth) / 2 }, [tab])
  if (!mine.length) return <div className="wrap pt-8"><Empty title="Post your first job"><p className="mb-5">Once a job is up, people can apply and you can add CVs to rank against it.</p><a href="#manage-jobs" className="btn btn-main">Go to Jobs</a></Empty></div>
  return <><div className="border-b border-line pt-5"><div className="wrap flex flex-wrap items-center gap-x-4 gap-y-2"><select className="field font-semibold text-lg! w-auto! max-w-full max-sm:grow" aria-label="Job" value={role.id} onChange={(e) => update({ roleId: e.target.value })}>{mine.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}</select><span className="ml-auto"><Switch checked={state.blind} onChange={(blind) => update({ blind })}>Blind review</Switch></span></div>
    <nav ref={nav} aria-label="Recruitment hub" className="wrap relative flex gap-1 overflow-x-auto [scrollbar-width:none] mt-2">{HIRING.map((t) => <a key={t.id} href={`#${t.id}`} aria-current={t.id === tab ? 'page' : undefined} className={cx('shrink-0 inline-flex items-center gap-2 min-h-12 px-3 font-semibold border-b-4 transition -outline-offset-3!', t.id === tab ? 'border-orange' : 'border-transparent text-soft hover:text-ink hover:border-mint')}><t.icon size={18} aria-hidden="true" />{t.label}</a>)}</nav></div>
    <div className="wrap pt-6" key={role.id}>{children}</div></>
}
