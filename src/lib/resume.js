// The résumé builder's document: as plain text (for scoring) and as a PDF with real, selectable text.
const M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const monthText = (v) => { if (!v) return ''; const [y, m] = v.split('-'); return m ? `${M[m - 1]} ${y}` : y }
export const period = (e) => [monthText(e.from), e.to ? monthText(e.to) : e.from ? 'Present' : ''].filter(Boolean).join(' - ')
export const splitSkills = (s) => s.split(/[,\n]/).map((x) => x.trim()).filter(Boolean)
const lines = (t) => (t ?? '').split('\n').map((x) => x.replace(/^[-•*]\s*/, '').trim()).filter(Boolean)
export const emptyResume = () => ({ name: '', profession: '', email: '', phone: '', address: '', summary: '', skills: '', color: '#0D2735', experience: [{ from: '', to: '', title: '', company: '', text: '' }], education: [{ degree: '', school: '', end: '' }] })

export function resumeText(r) {
  const out = [r.name, r.profession, [r.email, r.phone, r.address].filter(Boolean).join(' | ')]
  if (r.summary) out.push('', 'Summary', r.summary)
  const exp = r.experience.filter((e) => e.title || e.company)
  if (exp.length) { out.push('', 'Experience'); exp.forEach((e) => out.push([e.title, e.company].filter(Boolean).join(', '), period(e), ...lines(e.text).map((l) => `- ${l}`), '')) }
  const edu = r.education.filter((e) => e.degree || e.school)
  if (edu.length) out.push('', 'Education', ...edu.map((e) => [e.degree, e.school, monthText(e.end)].filter(Boolean).join(', ')))
  if (r.skills.trim()) out.push('', 'Skills', splitSkills(r.skills).join(', '))
  return out.filter((l, i) => l || out[i - 1]).join('\n').trim()
}
/** Letters the built-in PDF font cannot draw. */
export const unprintable = (r) => [...new Set(resumeText(r).match(/[^\x20-\x7e\n\u00a0-\u00ff–—‘’“”•…€]/g) ?? [])]

export async function resumePdf(r) {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const W = 595, H = 842, L = 48, wide = W - L * 2
  let y = 0
  const room = (h) => { if (y + h > H - 44) { doc.addPage(); y = 54 } }
  const put = (t, size, { bold, color = '#1f2b33', gap = 4, x = L, width = wide } = {}) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(size)
    for (const l of doc.splitTextToSize(t, width)) { room(size * 1.4); doc.setTextColor(color); doc.text(l, x, y); y += size * 1.4 }
    y += gap
  }
  doc.setFillColor(r.color); doc.rect(0, 0, W, 112, 'F')
  y = 52; put(r.name || 'Your name', 26, { bold: true, color: '#ffffff', gap: -8 })
  put(r.profession, 12, { color: '#ffffff', gap: 0 })
  put([r.email, r.phone, r.address].filter(Boolean).join('   |   '), 9.5, { color: '#ffffff' })
  y = 142
  const head = (t) => { room(60); put(t, 13, { bold: true, color: r.color, gap: -10 }); doc.setDrawColor(r.color); doc.setLineWidth(1); doc.line(L, y, W - L, y); y += 18 }
  if (r.summary) { head('Summary'); put(r.summary, 10.5, { gap: 12 }) }
  const exp = r.experience.filter((e) => e.title || e.company)
  if (exp.length) { head('Experience'); for (const e of exp) { room(50); put([e.title, e.company].filter(Boolean).join(', '), 11.5, { bold: true, gap: -2 }); put(period(e), 9.5, { color: '#5b6b75', gap: 1 }); for (const l of lines(e.text)) { room(16); doc.setTextColor('#1f2b33'); doc.setFontSize(10.5); doc.text('•', L + 2, y); put(l, 10.5, { x: L + 14, width: wide - 14, gap: 0 }) } y += 10 } }
  const edu = r.education.filter((e) => e.degree || e.school)
  if (edu.length) { head('Education'); for (const e of edu) put([e.degree, e.school, monthText(e.end)].filter(Boolean).join(', '), 10.5, { gap: 2 }); y += 10 }
  if (r.skills.trim()) { head('Skills'); put(splitSkills(r.skills).join(', '), 10.5) }
  return doc.output('blob')
}
