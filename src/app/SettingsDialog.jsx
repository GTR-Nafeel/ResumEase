import { useState } from 'react'
import { useStore, go } from '../lib/store.jsx'
import { Password, useSend } from '../site/ServerSignIn.jsx'
import { Dialog, Field, Switch } from '../components/ui.jsx'

export default function SettingsDialog({ onClose }) {
  const { state, me, plan, update, reset } = useStore()
  const person = (patch) => update((s) => ({ users: s.users.map((u) => (u.id === me.id ? { ...u, ...patch } : u)) }))
  return <Dialog title="Settings" onClose={onClose}><div className="grid gap-5">
    {state.server ? <Account onClose={onClose} /> : <><Field label="Name"><input className="field" value={me.name} onChange={(e) => person({ name: e.target.value })} /></Field><Field label="Email"><input className="field" readOnly value={me.email} /></Field></>}
    {me.kind === 'company' && <div className="card flex flex-wrap items-center gap-3"><p className="mr-auto"><b>{plan.name}</b><br /><span className="text-soft">{plan.points[0]}</span></p><a href="#pricing" className="btn btn-line" onClick={onClose}>Change plan</a></div>}
    <Field label="Appearance"><select className="field" value={state.theme} onChange={(e) => update({ theme: e.target.value })}><option value="auto">Match my device</option><option value="light">Light</option><option value="dark">Dark</option></select></Field>
    <Switch checked={state.trail} onChange={(trail) => update({ trail })}>Mouse trail</Switch>
    {!state.server && <div className="border-t border-line pt-5"><p className="mb-3">Everything is kept in this browser only. Clearing your browser data removes it.</p><button className="btn btn-line" onClick={() => { reset(); onClose() }}>Restore sample data</button></div>}
    {state.server && me.kind !== 'admin' && <Remove onClose={onClose} />}</div></Dialog>
}
function Account() {
  const { me, act, setToast } = useStore()
  const [name, setName] = useState(me.name), [current, setCurrent] = useState(''), [password, setPassword] = useState(''), [open, setOpen] = useState(false)
  const a = useSend(), b = useSend()
  return <><form className="flex items-end gap-2" onSubmit={a.send(async () => { await act('account/', { name }, { method: 'PATCH', quiet: true }); setToast({ text: 'Name saved' }) })}><span className="grow"><Field label="Name"><input required maxLength={120} className="field" value={name} onChange={(e) => setName(e.target.value)} /></Field></span><button className="btn btn-line" disabled={a.busy || name === me.name}>Save</button></form>{a.note}<Field label="Email"><input className="field" readOnly value={me.email} /></Field>
    {open ? <form className="card grid gap-4" onSubmit={b.send(async () => { await act('account/', { current, password }, { method: 'PATCH', quiet: true }); setOpen(false); setCurrent(''); setPassword(''); setToast({ text: 'Password changed' }) })}><Password label="Current password" value={current} onChange={setCurrent} /><Password fresh label="New password" value={password} onChange={setPassword} />{b.note}<button className="btn btn-main justify-self-start" disabled={b.busy}>Change password</button></form> : <button className="btn btn-line justify-self-start" onClick={() => setOpen(true)}>Change password</button>}</>
}
function Remove({ onClose }) {
  const { act, me } = useStore()
  const [open, setOpen] = useState(false), [password, setPassword] = useState(''), { busy, send, note } = useSend()
  return <div className="border-t border-line pt-5">{open ? <form className="grid gap-4" onSubmit={send(async () => { await act('account/', { password }, { method: 'DELETE', quiet: true }); onClose(); go('home') })}><p>{me.kind === 'company' ? 'This deletes your jobs, CVs, interviews and staff records.' : 'This deletes your account and anything you sent with it.'} It can't be undone.</p><Password value={password} onChange={setPassword} />{note}<button className="btn btn-pen dark:bg-tint justify-self-start" disabled={busy}>Delete my account</button></form> : <button className="btn btn-quiet text-soft -ml-4" onClick={() => setOpen(true)}>Delete account</button>}</div>
}
