// Turn an uploaded CV into plain text. Files are read in the browser and never uploaded anywhere.
// Two-column pages are read one column at a time. Same rules as backend/core/extract.py.
function toRows(words) {
  const rows = []
  for (const w of [...words].sort((a, b) => a.y - b.y || a.x - b.x)) { const r = rows.at(-1); if (r && Math.abs(r.y - w.y) <= Math.max(2.5, w.size * .35)) r.words.push(w); else rows.push({ y: w.y, words: [w] }) }
  for (const r of rows) { r.words.sort((a, b) => a.x - b.x); r.size = Math.max(...r.words.map((w) => w.size)) }
  return rows
}
const crosses = (r, x) => { const l = r.words.filter((w) => w.x < x), right = r.words.find((w) => w.x >= x); if (!l.length) return false; const edge = Math.max(...l.map((w) => w.end)); return edge > x + 1 || (!!right && right.x - edge < r.size * .9) }
function gutter(words, width) {
  const rows = toRows(words), letters = (l) => l.reduce((n, w) => n + w.text.replace(/[\d\W]/g, '').length, 0), all = letters(words)
  let best = null
  if (rows.length >= 12) for (let x = Math.floor(width * .22); x < width * .78; x += 3) {
    const cross = rows.filter((r) => crosses(r, x)).length, right = words.filter((w) => w.x >= x), share = letters(words.filter((w) => w.end <= x + 1)) / all
    if (cross > rows.length * .15 || share < .15 || share > .85 || letters(right) < 60 || rows.filter((r) => r.words.some((w) => w.x >= x)).length < 6) continue
    const key = cross * 10 + Math.abs(share - .5)
    if (!best || key < best.key) best = { key, x }
  }
  return best?.x
}
const joinRow = (ws) => ws.reduce((t, w, i) => t + (i && w.x - ws[i - 1].end > w.size * .15 && !/\s$/.test(t) && !/^\s/.test(w.text) ? ' ' : '') + w.text, '')
const joinRows = (rows) => rows.map((r, i) => (i && r.y - rows[i - 1].y > r.size * 2.1 ? '\n' : '') + joinRow(r.words)).join('\n')
export function pageText(words, width) {
  const x = words.length && gutter(words, width)
  if (!x) return joinRows(toRows(words))
  const out = [], tall = words.reduce((a, b) => (b.size > a.size ? b : a)), typical = words.map((w) => w.size).sort((a, b) => a - b)[words.length >> 1]
  const sides = [(w) => w.x < x, (w) => w.x >= x]
  if (tall.x >= x && tall.size > typical * 1.3) sides.reverse()
  let block = []
  const flush = () => { for (const s of sides) { const p = block.filter(s); if (p.length) out.push(joinRows(toRows(p))) } block = [] }
  for (const r of toRows(words)) if (crosses(r, x)) { flush(); out.push(joinRow(r.words)) } else block.push(...r.words)
  flush()
  return out.join('\n')
}
async function pdfText(buffer) {
  const [pdfjs, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.mjs')])
  globalThis.pdfjsWorker = worker // run on this page, so no separate worker file is needed
  const task = pdfjs.getDocument({ data: buffer, isEvalSupported: false })
  const pdf = await task.promise
  let out = ''
  for (let n = 1; n <= pdf.numPages; n++) {
    const page = await pdf.getPage(n), { items } = await page.getTextContent()
    out += pageText(items.filter((i) => typeof i.str === 'string' && i.str.trim()).map((i) => ({ text: i.str, x: i.transform[4], end: i.transform[4] + i.width, y: -i.transform[5], size: Math.abs(i.transform[3]) || i.height || 10 })), page.view[2]) + '\n'
  }
  await task.destroy()
  return out
}
async function docxText(buffer) {
  const mammoth = await import('mammoth/mammoth.browser.js')
  const { value } = await (mammoth.default ?? mammoth).extractRawText({ arrayBuffer: buffer })
  return value.replace(/\n\n/g, '\n')
}
/** Read a photo or scan of a CV. The engine is about 8 MB, so it only loads when an image is added. */
async function imageText(file) {
  const at = (n) => new URL(`ocr/${n}`, document.baseURI).href
  const [{ default: T, createWorker = T.createWorker }, eng] = await Promise.all([import('tesseract.js'), fetch(at('eng.txt')).then((r) => { if (!r.ok) throw new Error('missing'); return r.text() })])
  const data = Uint8Array.from(atob(eng), (c) => c.charCodeAt(0))
  const worker = await createWorker([{ code: 'eng', data }], 1, { workerPath: at('worker.js'), corePath: at('core.js'), workerBlobURL: false, cacheMethod: 'none' })
  try { return (await worker.recognize(file)).data.text } finally { await worker.terminate() }
}
export async function readFile(file) {
  if (file.size > 10e6) throw new Error('Larger than 10 MB. Export a smaller PDF.')
  const type = file.name.split('.').pop().toLowerCase()
  let text
  if (type === 'pdf') text = await pdfText(await file.arrayBuffer()).catch((e) => { throw new Error(e?.name === 'PasswordException' ? 'Password protected. Remove the password and add it again.' : 'This PDF could not be opened. Export it again and retry.') })
  else if (type === 'docx') text = await docxText(await file.arrayBuffer()).catch(() => { throw new Error('This Word file could not be opened. Save it again as .docx.') })
  else if (['jpg', 'jpeg', 'png', 'webp'].includes(type)) text = await imageText(file).catch(() => { throw new Error('This image could not be read here. Try a PDF or Word file.') })
  else if (type === 'txt' || type === 'md') text = await file.text()
  else throw new Error('Not a PDF, Word (.docx), image or text file.')
  text = text.replace(/\r/g, '').replace(/[\u00a0\t]/g, ' ').replace(/[●▪◦‣]/g, '•').replace(/\n{3,}/g, '\n\n').trim()
  if (text.length < 40) throw new Error('No text found. If it is a scanned PDF, add it as a JPG or PNG instead.')
  return text
}
const cell = (v) => { let s = String(v ?? ''); if (/^[=+\-@\t]/.test(s)) s = `'${s}`; return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s }
export const toCsv = (rows) => rows.map((r) => r.map(cell).join(',')).join('\r\n')
export const ACCEPT = '.pdf,.docx,.txt,.md,.jpg,.jpeg,.png,.webp'

const host = __SINGLE__ ? window.claude?.use?.('downloads') : null // the shared demo saves files through its viewer
/** Save a file. Returns false if this browser would not allow it. */
export async function save(name, blob) {
  const filename = name.replace(/[^\p{L}\p{N} ._-]/gu, '')
  if (__SINGLE__) { try { const d = await Promise.race([host, new Promise((r) => setTimeout(r, 6000, null))]); if (!d) return false; await d.save({ filename, data: blob }); return true } catch { return false } }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: filename })
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  return true
}
/** Rows (first row is the heading) as an Excel workbook. */
export async function saveExcel(name, rows) {
  const { default: write } = await import('write-excel-file/universal-single-thread')
  const data = rows.map((r, i) => r.map((v) => (i ? { value: v ?? '', type: typeof v === 'number' ? Number : String } : { value: String(v), fontWeight: 'bold' })))
  return save(name, await write(data, { columns: rows[0].map((h, i) => ({ width: Math.min(50, Math.max(...rows.map((r) => String(r[i] ?? '').length)) + 3) })) }).toBlob())
}
