import { useState } from 'react'
import { Copy } from 'lucide-react'
import { useStore } from '../lib/store.jsx'
import { SWAP_NAMES, checkWording, nameSwapTest } from '../lib/engine.js'
import { toCsv } from '../lib/files.js'
import { Switch, copy } from '../components/ui.jsx'

export default function Fairness() {
  const { state, update, role, plan, ranked, nameOf, nameInLog, setToast } = useStore()
  const [test, setTest] = useState(null)
  const run = () => setTest(ranked.map((c) => ({ id: c.id, base: c.result.score, rows: nameSwapTest(c.text, role, new Date(c.addedAt)) })))
  const moved = test?.filter((t) => t.rows.some((r) => r.score !== r.base)).length
  const risky = checkWording(role.jd), log = state.log.filter((l) => l.roleId === role.id)
  const checks = [
    [role.education < 2, 'Education rule', role.education >= 2 ? 'This job asks for a degree. Keep it only if the job cannot be done without one.' : 'No degree is required.'],
    [!risky.length, 'Job post wording', risky.length ? `${risky.map((r) => `“${r.word}”`).join(', ')} may put people off.` : 'Nothing found from our word list.'],
    [role.minYears <= 5, 'Years of work', role.minYears > 5 ? `${role.minYears} years is a high bar and favours older applicants. Could a skill stand in for it?` : `${role.minYears} years asked for.`],
    [state.blind, 'Blind review', state.blind ? 'Names, contacts, schools and pronouns are hidden.' : 'Names and schools are visible to whoever is reviewing.'],
  ]
  return <div className="grid gap-10">
    <section className="rounded-2xl bg-pen text-white p-6 sm:p-9 grid lg:grid-cols-[1fr_1.3fr] gap-8">
      <div><h1 className="text-3xl sm:text-4xl mb-3">Does a different name change the score?</h1><p className="mb-5 max-w-prose">This puts {SWAP_NAMES.length} other names on every CV for this job and scores them all again.</p><button className="btn btn-main" disabled={!ranked.length} onClick={run}>{test ? 'Run it again' : 'Run the name test'}</button></div>
      <div aria-live="polite">{test ? <><p className="text-2xl font-bold mb-3">{moved ? `${moved} of ${test.length} scores changed.` : `No. ${test.length * SWAP_NAMES.length} re-scores, every one identical.`}</p>
        <div className="overflow-x-auto"><table className="w-full text-left tabular-nums"><thead><tr><th className="py-1.5 pr-3">CV</th><th className="px-2">Original</th>{SWAP_NAMES.map((n) => <th key={n} className="px-2 font-normal text-sm">{n.split(' ')[0]}</th>)}</tr></thead><tbody>{test.map((t) => { const c = ranked.find((x) => x.id === t.id); return c && <tr key={t.id} className="border-t border-white/25"><th scope="row" className="font-semibold py-1.5 pr-3">{nameOf(c)}</th><td className="px-2 font-bold">{t.base}</td>{t.rows.map((r) => <td key={r.name} className="px-2">{r.score}</td>)}</tr> })}</tbody></table></div></>
        : <p className="lg:pt-2 max-w-prose">Names are never read by the scoring, so every number should match. You don't have to take our word for it.</p>}</div>
    </section>
    <section><div className="flex flex-wrap justify-between items-center gap-3 mb-4"><h2 className="text-2xl">This job's settings</h2><Switch checked={state.blind} onChange={(blind) => update({ blind })}>Blind review</Switch></div>
      <ul className="grid sm:grid-cols-2 gap-3">{checks.map(([ok, t, d]) => <li key={t} className="rounded-xl bg-panel p-4"><h3 className="text-lg flex justify-between gap-3 mb-1">{t}<span className={`rounded px-2 py-0.5 text-sm text-pen font-semibold tracking-normal ${ok ? 'bg-mint' : 'bg-pink'}`}>{ok ? 'Fine' : 'Look at this'}</span></h3><p className="text-soft">{d}</p></li>)}</ul>
      <p className="text-soft mt-4 max-w-prose">These checks help you spot problems early. They are not a legal bias audit: some places, New York City among them, require an independent one before you use a scoring tool to hire.</p></section>
    <section><div className="flex flex-wrap justify-between items-center gap-3 mb-3"><h2 className="text-2xl">Decision log</h2>{log.length > 0 && !plan.logExport && <span className="text-soft">Export comes with Premium</span>}{log.length > 0 && plan.logExport && <button className="btn btn-line" onClick={async () => setToast({ text: (await copy(toCsv([['When', 'Candidate', 'What happened', 'Score'], ...log.map((l) => [l.at, nameInLog(l), l.what, l.score])]))) ? 'Log copied as CSV' : 'Copying is blocked in this browser' })}><Copy size={18} aria-hidden="true" />Copy as CSV</button>}</div>
      {log.length ? <ul>{log.slice(0, 50).map((l) => <li key={l.id} className="border-t border-line py-3 grid sm:grid-cols-[11rem_12rem_1fr] gap-x-4"><time className="text-soft" dateTime={l.at}>{new Date(l.at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</time><b>{nameInLog(l)}</b><span>{l.what}</span></li>)}</ul> : <p className="text-soft">Stage moves and score changes will be recorded here, with the reason you give.</p>}</section>
  </div>
}
