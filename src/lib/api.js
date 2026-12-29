// Talks to the Django server. The single-file demo has no server and keeps everything in the browser.
export const SERVER = !__SINGLE__

const cookie = () => /(?:^|; )csrftoken=([^;]+)/.exec(document.cookie)?.[1] ?? ''
export async function call(path, body, method = body === undefined ? 'GET' : 'POST') {
  const form = body instanceof FormData
  let res
  try {
    res = await fetch(`/api/${path}`, { method, credentials: 'same-origin', headers: { 'X-CSRFToken': cookie(), ...(form || body === undefined ? {} : { 'Content-Type': 'application/json' }) }, body: form ? body : body === undefined ? undefined : JSON.stringify(body) })
  } catch { throw Object.assign(new Error("Can't reach the server. Check your connection."), { offline: true }) }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw Object.assign(new Error(data.error ?? `The server had a problem (${res.status}). Try again.`), { status: res.status })
  return data
}

/** Fields the server keeps for each kind of record. Anything else on a record is only for the screen. */
const FIELDS = {
  roles: ['title', 'team', 'place', 'type', 'jd', 'deadline', 'criteria', 'minYears', 'education', 'weights', 'cutoff', 'window', 'autoSchedule'],
  candidates: ['stage', 'notes', 'override', 'email', 'emailChecked'], interviews: ['candidateId', 'date', 'start', 'end'],
  departments: ['name'], employees: ['dept', 'name', 'email', 'position', 'salary'], blogs: ['title', 'summary', 'body', 'category', 'image'], categories: ['name'],
  log: ['roleId', 'cid', 'what', 'score'], users: [],
}
const MAY = { company: ['roles', 'candidates', 'interviews', 'departments', 'employees', 'log', 'users'], publisher: ['blogs', 'categories'], admin: ['users'], applicant: [] }
const pick = (row, keys) => Object.fromEntries(keys.map((k) => [k, row[k] ?? null]))

/** What changed between two states, as the list of edits the server understands. Undo works too: it is the same list the other way round. */
export function changes(from, to, kind) {
  const ops = []
  for (const c of MAY[kind] ?? []) {
    if (from[c] === to[c]) continue
    const old = new Map(from[c].map((r) => [r.id, r])), now = new Set(to[c].map((r) => r.id))
    for (const r of to[c]) {
      const o = old.get(r.id)
      if (o === r) continue
      const v = pick(r, FIELDS[c])
      if (!o || JSON.stringify(pick(o, FIELDS[c])) !== JSON.stringify(v)) if (!(o && c === 'users')) ops.push({ c, id: r.id, op: 'put', v })
    }
    if (c !== 'log') for (const r of from[c]) if (!now.has(r.id)) ops.push({ c, id: r.id, op: 'del' })
  }
  if (kind === 'company' && from.attendance !== to.attendance) for (const day of new Set([...Object.keys(from.attendance), ...Object.keys(to.attendance)])) {
    const a = from.attendance[day] ?? {}, b = to.attendance[day] ?? {}
    for (const e of new Set([...Object.keys(a), ...Object.keys(b)])) if (a[e] !== b[e]) ops.push(b[e] ? { c: 'attendance', id: `${day}:${e}`, op: 'put', v: b[e] } : { c: 'attendance', id: `${day}:${e}`, op: 'del' })
  }
  if (kind === 'applicant' && from.resume !== to.resume) ops.push({ c: 'resume', id: 'mine', op: 'put', v: to.resume })
  return ops
}
