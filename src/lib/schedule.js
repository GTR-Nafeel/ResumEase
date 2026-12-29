// Dates are plain local strings (YYYY-MM-DD, HH:MM) so they never shift with the time zone.
const pad = (n) => String(n).padStart(2, '0')
export const isoOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const isoDay = (offset = 0) => { const d = new Date(); d.setDate(d.getDate() + offset); return isoOf(d) }
const mins = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m }
const clock = (n) => `${pad(Math.floor(n / 60))}:${pad(n % 60)}`
const toDate = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d) }
export const niceDate = (iso, opts = { weekday: 'short', day: 'numeric', month: 'short' }) => toDate(iso).toLocaleDateString('en-GB', opts)
export const longDate = (iso) => niceDate(iso, { day: 'numeric', month: 'long', year: 'numeric' })
export const isOpen = (job) => job.deadline >= isoDay()

/** Give each person the next free slot in the job's interview window. */
export function planInterviews(win, people, roleId, existing = [], now = new Date()) {
  const queue = [...people], slots = [], today = isoOf(now), nowMin = now.getHours() * 60 + now.getMinutes()
  const size = Math.max(5, Number(win.minutes) || 30)
  for (const d = toDate(win.from); isoOf(d) <= win.to && queue.length; d.setDate(d.getDate() + 1)) {
    const date = isoOf(d)
    if (date < today) continue
    const busy = existing.filter((i) => i.date === date)
    let count = busy.filter((i) => i.roleId === roleId).length
    for (let t = mins(win.start); t + size <= mins(win.end) && queue.length && count < win.perDay; t += size) {
      if (date === today && t <= nowMin) continue
      if (busy.some((i) => mins(i.start) < t + size && t < mins(i.end))) continue
      slots.push({ person: queue.shift(), date, start: clock(t), end: clock(t + size) }); count++
    }
  }
  return { slots, left: queue }
}
