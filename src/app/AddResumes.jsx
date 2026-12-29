import { useRef, useState } from 'react'
import { FileUp, ClipboardPaste } from 'lucide-react'
import { useStore, uid } from '../lib/store.jsx'
import { ACCEPT, readFile } from '../lib/files.js'
import { SERVER, call } from '../lib/api.js'
import { parseResume } from '../lib/engine.js'
import { Dialog, Field, Loader, cx } from '../components/ui.jsx'

export default function AddResumes({ onAdded }) {
  const { state, update, role, plan, flush, accept, latest, setToast } = useStore()
  const input = useRef(null)
  const [over, setOver] = useState(false), [busy, setBusy] = useState(null), [errors, setErrors] = useState([]), [paste, setPaste] = useState(null)
  const add = (list, problems = []) => {
    const here = state.candidates.filter((c) => c.roleId === role.id)
    const emails = new Set(here.map((c) => parseResume(c.text).email.toLowerCase()).filter(Boolean))
    const ok = []
    for (const { text, file } of list) {
      const email = parseResume(text).email.toLowerCase()
      if (email && emails.has(email)) problems.push([file, 'Already added to this job. The same email address is on another CV.'])
      else if (here.length + ok.length >= plan.cvs) problems.push([file, `The ${plan.name} plan holds ${plan.cvs} CVs per job. Upgrade your plan to add more.`])
      else { if (email) emails.add(email); const n = new Date(); ok.push({ id: uid(), roleId: role.id, stage: 'new', text, file, addedAt: `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`, notes: '', override: null }) }
    }
    setErrors(problems)
    if (ok.length) { update((s) => ({ candidates: [...s.candidates, ...ok] }), { say: `${ok.length} ${ok.length > 1 ? 'CVs' : 'CV'} added` }); onAdded?.(ok[0].id) }
    return ok.length
  }
  /** With a server, each file is sent, read and checked there. */
  const upload = async (list) => {
    if (!(await flush())) return
    const problems = [], added = []
    for (const [i, x] of list.entries()) {
      setBusy(`Reading ${i + 1} of ${list.length}`)
      const f = new FormData(); if (x instanceof File) f.append('file', x); else f.append('text', x)
      try { added.push((await call(`jobs/${role.id}/cvs/`, f)).candidate) } catch (e) { problems.push([x.name ?? 'Pasted text', e.message]) }
    }
    if (added.length) { accept({ candidates: [...latest().candidates, ...added] }); setToast({ text: `${added.length} ${added.length > 1 ? 'CVs' : 'CV'} added` }); onAdded?.(added[0].id) }
    setBusy(null); setErrors(problems)
  }
  const read = async (files) => {
    if (SERVER) return upload([...files])
    const list = [], problems = []
    for (const [i, f] of [...files].entries()) {
      setBusy(`Reading ${i + 1} of ${files.length}`)
      try { list.push({ text: await readFile(f), file: f.name }) } catch (e) { problems.push([f.name, e.message]) }
    }
    setBusy(null); add(list, problems)
  }
  return <div>{busy && <Loader text={busy} />}
    <div onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); read(e.dataTransfer.files) }}
      className={cx('rounded-xl border-2 border-dashed p-3 flex flex-wrap items-center gap-2 transition', over ? 'border-blue bg-mint text-pen' : 'border-line')}>
      <input ref={input} type="file" multiple accept={ACCEPT} className="hidden" onChange={(e) => { read([...e.target.files]); e.target.value = '' }} />
      <button className="btn btn-main grow" disabled={!!busy} onClick={() => input.current.click()}><FileUp size={18} aria-hidden="true" />{busy ?? 'Add CVs'}</button>
      <button className="btn btn-line" onClick={() => setPaste('')}><ClipboardPaste size={18} aria-hidden="true" />Paste text</button>
      <p className="text-sm text-soft w-full">Drop PDF, Word, text or photo files here. {SERVER ? 'Only your company can open them.' : 'They stay in this browser.'}</p>
    </div>
    {errors.length > 0 && <div role="alert" className="mt-2 rounded-xl bg-pink text-pen p-3 text-sm"><ul className="grid gap-1.5">{errors.map(([f, m], i) => <li key={i}><b className="break-all">{f}</b><br />{m}</li>)}</ul><button className="font-semibold underline min-h-9" onClick={() => setErrors([])}>Dismiss</button></div>}
    {paste !== null && <Dialog title="Paste a CV" onClose={() => setPaste(null)}>
      <Field label="CV text" hint="Put the name on the first line. Headings such as Experience and Skills help the scoring."><textarea className="field min-h-64" autoFocus value={paste} onChange={(e) => setPaste(e.target.value)} /></Field>
      <button className="btn btn-main mt-4" disabled={paste.trim().length < 40} onClick={() => { SERVER ? upload([paste]) : add([{ text: paste.replace(/\r/g, '').trim(), file: 'Pasted text' }]); setPaste(null) }}>Add CV</button>
    </Dialog>}
  </div>
}
