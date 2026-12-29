// The ResumEase scoring engine.
// It runs in the browser, never calls a server, and has no randomness:
// the same CV and the same criteria always give the same score.
import { patterns, SKILL_NAMES } from './skills.js'

export const EDUCATION = ['Any', 'Diploma', "Bachelor's", "Master's", 'Doctorate']
// Skills 40%, experience 30%, education 30%, shortlist at 70: the balance ResumEase has always used.
export const DEFAULT_WEIGHTS = { must: 32, nice: 8, experience: 30, education: 30 }
export const DEFAULT_CUTOFF = 70
export const BANDS = [
  { min: 80, id: 'strong', label: 'Strong match' },
  { min: 65, id: 'good', label: 'Good match' },
  { min: 45, id: 'partial', label: 'Partial match' },
  { min: 0, id: 'low', label: 'Low match' },
]
export const bandFor = (score) => BANDS.find((b) => score >= b.min)

// Section headings, as whole lines. Order matters: the first match wins.
const HEADINGS = [
  ['experience', /^((work|professional|relevant|employment|career|job|industry|internship|volunteer|teaching|clinical|previous|other) )*(experiences?|history|employment|internships?|career summary)( (and|&) (experience|history|internships?|employment))?$/i],
  ['projects', /^((selected|personal|key|academic|major|recent|notable|university|final year|freelance) )*(projects?|portfolio)( (work|experience))?$/i],
  ['skills', /^((technical|key|core|professional|relevant|it|computer|digital|soft|hard|additional|other|programming|areas of) )*(skills?|competenc(y|ies)|tools|technologies|expertise|proficienc(y|ies)|languages (and|&) (tools|frameworks|technologies)|tech stack|programming languages)( ?(and|&|\/) ?(abilities|tools|technologies|competencies|expertise|interests|skills|strengths))*( (summary|set))?$/i],
  ['education', /^((academic|educational|formal) )*(education|qualifications?|background|academics|studies|education details)( ?(and|&) ?(training|qualifications?|certifications?|certificates))?$/i],
  ['certifications', /^((professional|online|technical|relevant) )*(certifications?|certificates?|licen[cs]es?|training|trainings|courses?|coursework)( ?(and|&) ?(certifications?|certificates|licen[cs]es|training|courses|awards))*$/i],
  ['summary', /^((professional|career|personal|executive|my) )*(summary|profile|about( me)?|objectives?|overview|statement|bio)$/i],
  ['other', /^(languages?( known)?|interests|hobbies( (and|&) interests)?|references?|awards?( (and|&) (achievements|honou?rs))?|achievements|honou?rs|volunteering|publications|personal( (details|information|data))?|contact( (me|details|info|information))?|declaration|extracurricular activities|activities|strengths)$/i],
]
const SHOWN = new Set(['experience', 'projects', 'certifications'])
const headingOf = (t) => t.length > 0 && t.length < 48 && HEADINGS.find(([, re]) => re.test(t))

/** Split text into lines that know their section and position. */
export function readLines(text) {
  let at = 0, section = 'top'
  return text.split('\n').map((raw) => {
    const start = at
    at += raw.length + 1
    let clean = raw.trim().replace(/^[-•*#=|_\s]+|[-:=|_\s]+$/g, '')
    if (/^(\S ){3,}\S$/.test(clean)) clean = clean.replace(/ /g, '') // "S K I L L S"
    const head = headingOf(clean)
    if (head) { section = head[0]; return { text: raw, start, section, heading: true } }
    // "Skills: React, SQL" starts a section and carries content on the same line
    const inline = /^([A-Za-z&/ ]{3,40}?)\s*:\s*\S/.exec(clean)
    const h = inline && headingOf(inline[1])
    if (h && h[0] !== 'other') section = h[0]
    return { text: raw, start, section, heading: false }
  })
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const MON = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)"
const YEAR = '(?:19|20)\\d{2}'
const DATE = `(?:(?:\\d{1,2}(?:st|nd|rd|th)?[ ,]+)?${MON}(?:[ .,-]+(?:\\d{1,2}(?:st|nd|rd|th)?,[ ]*)?${YEAR}|[ .]*['’]\\d{2})|${YEAR}[-/.](?:1[0-2]|0?[1-9])(?:[-/.]\\d{1,2})?(?!\\d)|(?:\\d{1,2}[-/.])?\\d{1,2}[-/.]${YEAR}|${YEAR})`
const NOW = '(?:present|current(?:ly)?|now|today|ongoing|till date|to date|date|continu(?:ing|ed))'
const RANGE = new RegExp(`(?<![\\w/.-])(${DATE})[ ]*(?:-|–|—|to|until|till|through|upto|up to)\\s*(${DATE}|${NOW})(?![\\w/]|-\\w)`, 'gi')
const OPEN = new RegExp(`(?<![\\w/.-])(?:since[ ]+(${DATE})|(${DATE})[ ]*(?:onwards?|-[ ]*$|–[ ]*$))(?![\\w/])`, 'gi')
const LONE = new RegExp(`(?<![\\w/.-])${DATE}(?![\\w/])`, 'i')

/** Any date style to a month count. `whole` is true when only the year was given. */
export function readDate(t) {
  let m
  if ((m = new RegExp(`(${MON})[ .,-]*(?:\\d{1,2}(?:st|nd|rd|th)?,[ ]*)?(?:(${YEAR})|['’](\\d{2}))`, 'i').exec(t))) return { at: (m[2] ? Number(m[2]) : 2000 + Number(m[3])) * 12 + MONTHS.indexOf(m[1].toLowerCase().slice(0, 3)), whole: false }
  if ((m = new RegExp(`^(${YEAR})[-/.](\\d{1,2})`).exec(t))) return { at: Number(m[1]) * 12 + Number(m[2]) - 1, whole: false }
  if ((m = new RegExp(`^(?:(\\d{1,2})[-/.])?(\\d{1,2})[-/.](${YEAR})$`).exec(t))) { const mid = Number(m[2]), mon = mid > 12 && m[1] ? Number(m[1]) : mid; return { at: Number(m[3]) * 12 + Math.min(12, Math.max(1, mon)) - 1, whole: false } }
  return { at: Number(t.slice(0, 4)) * 12, whole: true }
}
export const monthLabel = (m) => `${MONTHS[m % 12][0].toUpperCase()}${MONTHS[m % 12].slice(1)} ${Math.floor(m / 12)}`

const SCHOOL = /\b(universit(y|ies)|college|school|institute|academy|graduat(ed|ion)|matric(ulation)?|gpa|cgpa)\b/i
function readJobs(text, lines, asOf) {
  const now = asOf.getFullYear() * 12 + asOf.getMonth()
  const titled = lines.some((l) => l.heading && l.section === 'experience')
  // Without an Experience heading, use what is left once study and project dates are set aside
  const use = (l) => !l.heading && (titled ? l.section === 'experience' : ['top', 'summary', 'other', 'experience'].includes(l.section) && !SCHOOL.test(l.text) && !findEducation(l.text))
  const jobs = []
  let lone = 0
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]
    if (!use(l)) continue
    // A range may finish on the next line: "Jan 2020 -" / "Present"
    const next = lines[i + 1], t = /(?:-|–|—|\bto)\s*$/i.test(l.text) && next && use(next) ? `${l.text}\n${next.text}` : l.text
    const add = (a, b, index, length) => {
      const from = readDate(a), end = b && !new RegExp(`^${NOW}$`, 'i').test(b) ? readDate(b) : null
      // Months are counted whole, so Jan to Mar is three. Years alone are taken from January to January.
      let to = end ? (end.whole ? end.at : end.at + 1) : now
      if (end?.whole && from.whole && end.at === from.at) to = from.at + 6
      to = Math.min(now, to)
      if (to >= from.at) jobs.push({ from: from.at, to, start: l.start + index, end: l.start + index + length })
    }
    let hit = false
    for (const m of t.matchAll(RANGE)) if (m.index < l.text.length) { add(m[1], m[2], m.index, m[0].length); hit = true }
    if (!hit) for (const m of l.text.matchAll(OPEN)) { add(m[1] ?? m[2], null, m.index, m[0].length); hit = true }
    if (!hit && l.text.trim().length < 60 && LONE.test(l.text)) lone++
  }
  return { jobs: jobs.sort((a, b) => a.from - b.from || a.to - b.to), lone }
}
function mergeMonths(jobs) {
  let total = 0, end = -1
  const gaps = []
  for (const j of jobs) {
    if (end >= 0 && j.from - end > 6) gaps.push({ from: end, to: j.from })
    if (j.to > end) { total += j.to - Math.max(j.from, end); end = j.to }
  }
  return { total, gaps }
}

const EDU = [
  [4, /\b(ph\.? ?d|d\.?phil|doctorate|doctor of (philosophy|science|education|business|medicine|engineering))\b/i],
  [3, /\b(master(?:['’]?s)?(?= (?:of|in|degree|program))|master['’]s|m\.? ?sc|mba|m\.? ?phil|m\.?s\.? (?:in|computer|degree|data|software|information)|mscs|m\.? ?tech|m\.? ?eng|m\.? ?com|m\.? ?ed|post ?graduate degree)\b/i],
  [2, /\b(bachelor(?:['’]?s)?|b\.? ?sc|bba|bscs|bsse|bsit|b\.?s\.? (?:in|computer|software|information|degree|\()|b\.? ?tech|b\.? ?eng|b\.? ?com|b\.? ?ed|mbbs|llb|b\.?a\.? (?:in|english|\(hons)|undergraduate degree|associate engineer degree)\b/i],
  [2, /\bBS(?:c)? [A-Z][a-z]+/],
  [1, /\b(diploma|associate(?:['’]s)? degree|intermediate|hnd|a[- ]levels?|dae|fsc|ics|higher secondary)\b/i],
]
const findEducation = (text) => { for (const [level, re] of EDU) { const m = re.exec(text); if (m) return { level, index: m.index, length: m[0].length } } return null }

const NOT_NAME = /^(curriculum vitae|resume|résumé|cv|bio ?data|personal (details|information|profile)|profile|contact|page \d+)$/i
const JOB_WORD = /\b(developer|engineer|designer|manager|analyst|officer|assistant|specialist|consultant|accountant|teacher|nurse|student|intern|executive|administrator|technician|writer|lead|director|full stack|front[- ]?end|software|web|sales|marketing)\b/i
const nameLike = (t) => t.length >= 3 && t.length <= 48 && /^\p{L}[\p{L}.'’-]*( \p{L}[\p{L}.'’-]*){1,4}$/u.test(t) && !NOT_NAME.test(t) && !headingOf(t) && !JOB_WORD.test(t) && !SCHOOL.test(t)
/** The candidate's name: a "Name:" label if there is one, otherwise the first line near the top that reads like one. */
function findName(lines) {
  const tidy = (t) => t.replace(/,? (ph\.?d|mba|m\.?sc|b\.?sc|md|cpa|pmp|esq|jr|sr|dds|dvm)\.?$/i, '').replace(/^(mr|mrs|ms|miss|dr|engr)\.? /i, '').replace(/\s+/g, ' ').trim()
  for (const l of lines.slice(0, 40)) { const m = /^\s*(?:full |candidate )?name\s*[:\-–]\s*(.+)$/i.exec(l.text); if (m) { const t = tidy(m[1].split(/\s{3,}|\||,/)[0].trim()); if (/^\p{L}[\p{L}.'’ -]{1,60}$/u.test(t)) return t } }
  // A name set large, one word per line
  const [one, two] = lines.filter((x) => x.text.trim()).slice(0, 2), word = /^\p{L}[\p{L}'’-]{1,20}$/u
  if (two && !one.heading && !two.heading && word.test(one.text.trim()) && word.test(two.text.trim())) { const t = `${one.text.trim()} ${two.text.trim()}`; if (nameLike(t)) return t }
  const pick = (l) => { const t = tidy(l.text.split(/\s{3,}|\||•/)[0].replace(/\s+/g, ' ').trim()); return nameLike(t) && !findEducation(t) ? t : '' }
  const body = lines.filter((x) => x.text.trim() && !x.heading)
  // Before the first heading, or, when a side column was read first, just above the email address
  const at = body.findIndex((l) => /@[\w-]+\./.test(l.text))
  for (const l of [...body.filter((x) => x.section === 'top').slice(0, 8), ...(at < 0 ? [] : body.slice(Math.max(0, at - 4), at + 1).reverse())]) { const t = pick(l); if (t) return t }
  return ''
}

export function parseResume(text, asOf = new Date()) {
  const lines = readLines(text)
  const { jobs, lone } = readJobs(text, lines, asOf)
  const { total, gaps } = mergeMonths(jobs)
  const name = findName(lines)
  let years = Math.round((total / 12) * 10) / 10, yearsSpan = jobs.map((j) => [j.start, j.end]), yearsFrom = 'dates'
  if (!jobs.length) {
    const m = /(\d{1,2})\s*\+?\s*(?:years|yrs)/i.exec(text)
    yearsFrom = m ? 'claim' : 'none'
    if (m) { years = Number(m[1]); yearsSpan = [[m.index, m.index + m[0].length]] }
  }
  // Letters after a name are not proof of a degree, so the Education section decides when there is one
  const has = lines.some((l) => l.section === 'education')
  const eduLine = lines.filter((l) => !l.heading && (has ? l.section === 'education' : ['top', 'summary', 'certifications'].includes(l.section) && !(name && l.text.includes(name))))
    .map((l) => { const e = findEducation(l.text); return e && { ...e, start: l.start + e.index, line: l.text.trim() } })
    .filter(Boolean).sort((a, b) => b.level - a.level)[0]
  const studying = !!eduLine && /\b(in progress|expected|ongoing|pursuing|present|current(ly)?|enrolled)\b/i.test(eduLine.line)
  return {
    name, lines, jobs, gaps, years, yearsSpan, yearsFrom, lone, studying,
    email: /[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[A-Za-z]{2,}/.exec(text)?.[0] ?? '',
    phone: findPhone(text),
    education: eduLine ?? { level: 0, line: '' },
  }
}
/** A phone number has 9 to 15 digits and is not a date range. */
function findPhone(text) {
  for (const m of text.matchAll(/(?<![\w.])(?:\+|\(|\d)[\d ().-]{7,20}\d(?!\w*@)/g)) {
    const t = m[0].trim(), n = t.replace(/\D/g, '').length
    if (n >= 9 && n <= 15 && !new RegExp(`${YEAR}\\s*-\\s*${YEAR}|^${YEAR}[-/.]\\d{1,2}[-/.]\\d{1,2}`).test(t)) return t
  }
  return ''
}

/** Every place a criterion is mentioned, best evidence first. */
export function findEvidence(lines, label) {
  const out = []
  for (const l of lines) {
    if (l.heading) continue
    for (const re of patterns(label)) for (const m of l.text.matchAll(re)) {
      if (/\b(no|not(?! only)|without|never|lack(ing)?|(want|hope|hoping|eager|keen|willing|plan|planning|looking|like) to learn)\b[^.;,]{0,30}$/i.test(l.text.slice(0, m.index))) continue
      out.push({ start: l.start + m.index, end: l.start + m.index + m[0].length, line: l.text.trim().replace(/^[-•*]\s*/, ''), shown: SHOWN.has(l.section) })
    }
  }
  return out.sort((a, b) => b.shown - a.shown || a.start - b.start)
}

export function scoreResume(text, role, asOf = new Date()) {
  const cv = parseResume(text, asOf)
  const weights = { ...DEFAULT_WEIGHTS, ...role.weights }
  const criteria = role.criteria.map((c) => {
    const evidence = findEvidence(cv.lines, c.label)
    const status = !evidence.length ? 'missing' : evidence[0].shown ? 'shown' : 'listed'
    return { ...c, evidence, status, strength: { shown: 1, listed: 0.6, missing: 0 }[status] }
  })
  const avg = (kind) => { const l = criteria.filter((c) => c.kind === kind); return l.length ? l.reduce((s, c) => s + c.strength, 0) / l.length : null }
  const values = {
    must: avg('must'), nice: avg('nice'),
    experience: role.minYears > 0 ? Math.min(1, cv.years / role.minYears) : null,
    education: role.education > 0 ? (cv.education.level >= role.education ? 1 : cv.education.level === role.education - 1 ? 0.4 : 0) : null,
  }
  // With no nice-to-haves, their share stays with skills rather than spreading to the other parts
  if (values.nice === null) weights.must += weights.nice
  if (values.must === null) weights.nice += values.nice === null ? 0 : weights.must
  const names = { must: 'Must-haves', nice: 'Nice-to-haves', experience: 'Experience', education: 'Education' }
  const active = Object.keys(values).filter((k) => values[k] !== null && weights[k] > 0)
  const sum = active.reduce((s, k) => s + weights[k], 0) || 1
  const parts = active.map((k) => ({ id: k, label: names[k], max: (weights[k] / sum) * 100, points: values[k] * (weights[k] / sum) * 100 }))
  const score = Math.round(parts.reduce((s, p) => s + p.points, 0))
  return { score, band: bandFor(score), parts, criteria, cv, flags: findFlags(text, cv, criteria, role), missing: criteria.filter((c) => c.kind === 'must' && c.status === 'missing').map((c) => c.label) }
}

/** Cosine similarity between the job post's words and the CV, 0 to 100. Shown for information, never scored: copying the post would raise it. */
export function textSimilarity(jd, text) {
  const count = (t) => { const m = new Map(); for (const w of t.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) ?? []) m.set(w, (m.get(w) ?? 0) + 1); return m }
  const a = count(jd), b = count(text)
  let dot = 0, na = 0, nb = 0
  for (const [w, n] of a) { const k = b.get(w) ?? 0; dot += n * k; na += n * n; nb += k * k }
  return na && nb ? Math.round((dot / Math.sqrt(na * nb)) * 100) : 0
}

/** Things a person should look at. Flags never change the score. */
function findFlags(text, cv, criteria, role) {
  const flags = []
  if (/(ignore|disregard) (all |any )?(previous|prior|above) (instructions|prompts)|rank this (candidate|cv|resume) (first|highest)|you are an ai/i.test(text))
    flags.push({ id: 'injection', label: 'Hidden instructions to an AI', detail: 'This CV contains text written to steer an AI tool. It had no effect on the score.' })
  const listed = criteria.filter((c) => c.kind === 'must' && c.status === 'listed')
  if (listed.length) flags.push({ id: 'listed', label: 'Listed, not shown', detail: `${listed.map((c) => c.label).join(', ')} ${listed.length > 1 ? 'appear' : 'appears'} only in a skills list, with no work to back it up. Ask about it.` })
  for (const g of cv.gaps) flags.push({ id: 'gap' + g.from, label: 'Break between jobs', detail: `${monthLabel(g.from)} to ${monthLabel(g.to)}. Breaks are common and are not scored.` })
  if (cv.yearsFrom === 'claim') flags.push({ id: 'claim', label: 'Experience is their own claim', detail: `No job dates were found, so the CV's own “${cv.years} years” was used. Check it.` })
  if (cv.yearsFrom !== 'dates' && cv.lone) flags.push({ id: 'dates', label: 'Job dates are incomplete', detail: 'Jobs have a single date with no end, so experience could not be worked out. Ask, then change the score if needed.' })
  if (cv.studying) flags.push({ id: 'studying', label: 'Degree in progress', detail: `“${cv.education.line}” may not be finished. It is counted as if it were.` })
  if (!cv.name) flags.push({ id: 'name', label: 'Name not found', detail: 'The file name is shown instead.' })
  if (!cv.email && !cv.phone) flags.push({ id: 'contact', label: 'No contact details', detail: 'No email or phone number was found.' })
  const words = (t) => t.toLowerCase().match(/[a-z]{3,}/g) ?? []
  const grams = (t) => { const w = words(t); return new Set(w.slice(4).map((_, i) => w.slice(i, i + 5).join(' '))) }
  const jd = grams(role.jd ?? '')
  if (jd.size > 20) {
    const copied = [...grams(text)].filter((g) => jd.has(g)).length / jd.size
    if (copied > 0.25) flags.push({ id: 'copied', label: 'Copies the job post', detail: `${Math.round(copied * 100)}% of the job post's phrases appear word for word in this CV.` })
  }
  return flags
}

/** Read a job post: which skills it needs, how many years, what education. */
export function parseJob(jd) {
  let kind = 'must'
  const found = new Map()
  for (const raw of jd.split('\n')) {
    const l = raw.trim()
    const nice = /\b(nice to have|nice-to-have|preferred|bonus|a plus|desirable|advantage|optional)\b/i.test(l)
    if (l.length < 60 && /(require|must|need|you have|qualification|responsib|what you)/i.test(l) && !nice) kind = 'must'
    if (l.length < 40 && nice) kind = 'nice'
    for (const s of SKILL_NAMES) if (patterns(s).some((re) => l.search(re) >= 0)) {
      const k = nice ? 'nice' : kind
      if (!found.has(s) || k === 'must') found.set(s, k)
    }
  }
  // "React Native" also contains "React", so drop the shorter one only when it never appears alone
  if (found.has('React Native') && !/react(?![ -]native)/i.test(jd)) found.delete('React')
  const years = /(\d{1,2})\s*(?:\+|(?:-|–|to)\s*\d{1,2})?\s*(?:years|yrs)/i.exec(jd)
  return {
    criteria: [...found].map(([label, k]) => ({ id: label.toLowerCase(), label, kind: k })),
    minYears: years ? Number(years[1]) : 0,
    education: findEducation(jd)?.level ?? 0,
  }
}

const RISKY = [
  [/\b(young|youthful|recent graduates? only|digital native|energetic)\b/gi, 'Can put off older applicants. Describe the work instead.'],
  [/\b(rockstar|ninja|guru|dominant|aggressive)\b/gi, 'Tends to narrow who applies. Name the skill you mean.'],
  [/\b(native (english )?speakers?|mother tongue)\b/gi, 'Can exclude by origin. Ask for the level of fluency the job needs.'],
  [/\b(he|his|him|salesman|chairman|manpower|female only|male only|males|females)\b/gi, 'Points to one gender. Use neutral wording.'],
  [/\b(able-bodied|physically fit)\b/gi, 'Can exclude disabled people. State the actual task.'],
  [/\b(unmarried|single only|marital status|max(imum)? age|under \d\d years|age limit)\b/gi, 'Not related to the job, and unlawful to ask in many countries.'],
  [/\b(top[- ]tier universit(y|ies)|prestigious universit(y|ies)|ivy league)\b/gi, 'Screens on background. Ask for the skill instead.'],
]
export function checkWording(jd) {
  const out = []
  for (const [re, why] of RISKY) for (const m of jd.matchAll(re)) if (!out.some((o) => o.word.toLowerCase() === m[0].toLowerCase())) out.push({ word: m[0], why })
  return out
}

/** Ranges to black out so the reader judges the work, not the person. */
export function redactions(text, cv) {
  const out = []
  const add = (re) => { for (const m of text.matchAll(re)) out.push({ start: m.index, end: m.index + m[0].length }) }
  for (const part of cv.name.split(/\s+/).filter((p) => p.length > 2)) add(new RegExp(`(?<!\\p{L})${part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?!\\p{L})`, 'giu'))
  add(/[\w.+-]+@[\w-]+\.[\w.]+\w/g)
  add(/(?:\+|\b)\d[\d ()-]{8,}\d/g)
  add(/\b(?:https?:\/\/|www\.|linkedin\.com|github\.com)[^\s,|]*/gi)
  add(/\b(he|she|him|her|his|hers|mr|mrs|ms|miss)\b\.?/gi)
  add(/\b(date of birth|dob|age|gender|sex|nationality|religion|marital status|father'?s name)\s*:.*/gi)
  add(/\b[\p{Lu}][\p{L}]+(?: [\p{L}]+){0,3} (?:University|College|Institute)\b|\bUniversity of [\p{Lu}]\p{L}+/gu)
  return mergeRanges(out)
}
/** Black out identity in a short quote from the CV. */
export const hideIdentity = (line, cv) => redactions(line, cv).reverse().reduce((t, r) => t.slice(0, r.start) + '████' + t.slice(r.end), line)
export function mergeRanges(list) {
  const out = []
  for (const r of [...list].sort((a, b) => a.start - b.start)) {
    const last = out.at(-1)
    if (last && r.start <= last.end) last.end = Math.max(last.end, r.end)
    else out.push({ ...r })
  }
  return out
}

/** Swap the name on a CV and score it again. A fair engine gives the same number. */
export const SWAP_NAMES = ['Aisha Rahman', 'James Miller', 'Chen Wei', 'Lakisha Brown', 'Fatima Zahra', 'Pavel Novak']
export function nameSwapTest(text, role, asOf) {
  const base = scoreResume(text, role, asOf)
  const parts = base.cv.name.split(/\s+/)
  return SWAP_NAMES.map((name) => {
    const [f, l] = name.split(' ')
    let t = text
    if (base.cv.name) t = t.replaceAll(base.cv.name, name).replaceAll(parts[0], f).replaceAll(parts.at(-1), l)
    return { name, score: scoreResume(t, role, asOf).score, base: base.score }
  })
}

export function interviewQuestions(result, blind = false) {
  const q = []
  for (const c of result.criteria.filter((c) => c.kind === 'must')) {
    if (c.status === 'missing') q.push({ about: c.label, why: 'Not on the CV', text: `This role uses ${c.label}. What have you done with it, or with something close to it?` })
    if (c.status === 'listed') q.push({ about: c.label, why: 'Listed, not shown', text: `You list ${c.label}. Tell me about the last thing you did with it and what went wrong along the way.` })
  }
  for (const c of result.criteria.filter((c) => c.status === 'shown').slice(0, 3)) {
    const line = blind ? hideIdentity(c.evidence[0].line, result.cv) : c.evidence[0].line
    q.push({ about: c.label, why: 'Shown in their work', text: `Your CV says: “${line.length > 130 ? line.slice(0, 130).trim() + '…' : line}” What was your part in that, and how did you know it worked?` })
  }
  return q
}
