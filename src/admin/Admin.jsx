import { useState } from 'react'
import { useStore } from '../lib/store.jsx'
import { planOf } from '../lib/plans.js'
import { when } from '../site/Blogs.jsx'
import { Dialog, Empty, Tabs } from '../components/ui.jsx'

const KIND = { applicant: 'Applicant', company: 'Company', publisher: 'Publisher', admin: 'Admin' }
function byMonth(dates) {
  const now = new Date(), out = []
  for (let i = 5; i >= 0; i--) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); out.push([d.toLocaleDateString('en-GB', { month: 'short' }), dates.filter((x) => { const t = new Date(x); return t.getFullYear() === d.getFullYear() && t.getMonth() === d.getMonth() }).length]) }
  return out
}
function Chart({ title, dates }) {
  const rows = byMonth(dates), max = Math.max(1, ...rows.map((r) => r[1]))
  return <section className="card"><h2 className="text-xl mb-5">{title}</h2><div className="flex items-end gap-3 h-44">{rows.map(([m, n]) => <div key={m} className="grow h-full flex flex-col justify-end items-center gap-1 group"><b className="tabular-nums">{n}</b><span className="w-full rounded-t-md bg-teal group-hover:bg-orange transition-colors" style={{ height: `${(n / max) * 72}%`, minHeight: 3 }} /><span className="text-sm text-soft">{m}</span></div>)}</div></section>
}
export default function Admin() {
  const { state, me, update } = useStore()
  const [tab, setTab] = useState('users'), [del, setDel] = useState(null)
  const companies = state.users.filter((u) => u.kind === 'company'), users = [...state.users].sort((a, b) => b.joined.localeCompare(a.joined))
  const remove = (u) => { update((s) => { const roles = s.roles.filter((r) => r.owner !== u.id), keep = (id) => roles.some((r) => r.id === id); return u.kind === 'company' && roles.length ? { users: s.users.filter((x) => x.id !== u.id), roles, candidates: s.candidates.filter((c) => keep(c.roleId)), interviews: s.interviews.filter((i) => keep(i.roleId)), departments: s.departments.filter((d) => d.owner !== u.id) } : { users: s.users.filter((x) => x.id !== u.id) } }, { say: `${u.name} deleted` }); setDel(null) }
  return <><h1 className="text-3xl mb-6">Site dashboard</h1>
    <dl className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">{[['Users', state.users.length], ['Companies', companies.length], ['Jobs', state.roles.length], ['Applications', state.stats?.applications ?? state.candidates.length]].map(([l, n]) => <div key={l} style={{ '--pen-color': 'var(--mint)' }} className="mark-card rounded-2xl bg-panel p-5"><dt className="text-soft">{l}</dt><dd className="text-5xl font-bold tracking-tight tabular-nums">{n}</dd></div>)}</dl>
    <div className="grid lg:grid-cols-2 gap-4 mb-10"><Chart title="New users each month" dates={state.users.map((u) => u.joined)} /><Chart title="New subscriptions each month" dates={state.subscriptions.map((s) => s.at)} /></div>
    <div className="border-b border-line mb-4"><Tabs label="Records" value={tab} onChange={setTab} items={[{ id: 'users', label: 'Users', count: users.length }, { id: 'companies', label: 'Companies', count: companies.length }, { id: 'subs', label: 'Subscriptions', count: state.subscriptions.length }, { id: 'messages', label: 'Messages', count: state.messages.length }]} /></div>
    <div role="tabpanel" className="overflow-x-auto">
      {tab === 'users' && <table className="table"><thead><tr><th>User</th><th>Type</th><th>Joined</th><th>Last login</th><th /></tr></thead><tbody>{users.map((u) => <tr key={u.id}><td><b>{u.name}</b><br /><span className="text-soft">{u.email}</span></td><td>{KIND[u.kind]}</td><td className="whitespace-nowrap">{when(u.joined)}</td><td className="whitespace-nowrap">{u.last ? when(u.last) : 'Never'}</td><td>{u.id !== me.id && <button className="btn btn-quiet text-soft" onClick={() => setDel(u)}>Delete</button>}</td></tr>)}</tbody></table>}
      {tab === 'companies' && <table className="table"><thead><tr><th>Company</th><th>Plan</th><th>Jobs</th><th>Joined</th></tr></thead><tbody>{companies.map((u) => <tr key={u.id}><td className="font-semibold">{u.name}</td><td>{planOf(u.plan).name}</td><td>{state.roles.filter((r) => r.owner === u.id).length}</td><td>{when(u.joined)}</td></tr>)}</tbody></table>}
      {tab === 'subs' && <table className="table"><thead><tr><th>Company</th><th>Plan</th><th>Billing</th><th>Subscribed</th></tr></thead><tbody>{state.subscriptions.map((s) => <tr key={s.id}><td className="font-semibold">{s.company}</td><td>{planOf(s.plan).name}</td><td>{s.yearly ? 'Yearly' : 'Monthly'}</td><td>{when(s.at)}</td></tr>)}</tbody></table>}
      {tab === 'messages' && (state.messages.length ? <ul className="grid gap-3">{state.messages.map((m) => <li key={m.id} className="card"><b>{m.name}</b> <span className="text-soft">{m.email}, {when(m.at)}</span><p className="mt-2 whitespace-pre-wrap">{m.text}</p></li>)}</ul> : <Empty title="No messages">Messages from the contact form appear here.</Empty>)}</div>
    {del && <Dialog title={`Delete ${del.name}?`} onClose={() => setDel(null)}><p className="mb-5">{del.kind === 'company' ? 'Their jobs, CVs, interviews and departments go too.' : 'They will no longer be able to log in.'}</p><button className="btn btn-pen dark:bg-tint" onClick={() => remove(del)}>Delete user</button></Dialog>}</>
}
