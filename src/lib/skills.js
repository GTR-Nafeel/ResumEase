// The skill list lives in shared/skills.json, which the server reads too.
// Each skill has the other ways people write it. Prefix "=" means match the exact capitals
// (so the tool Excel matches but the verb "excel" does not).
import SKILLS from '../../shared/skills.json' with { type: 'json' }
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')
const byName = new Map(Object.keys(SKILLS).map((k) => [k.toLowerCase(), k]))
const cache = new Map()
/** Regex list for a skill label. Unknown labels are matched as typed. */
export function patterns(label) {
  if (!cache.has(label)) {
    const key = byName.get(label.toLowerCase())
    cache.set(label, (key ? SKILLS[key] : [label]).map((a) => {
      const exact = a[0] === '='
      return new RegExp(`(?<![\\w+#.-])${esc(exact ? a.slice(1) : a).replace(/ /g, '\\s+')}(?![\\w+#]|\\.\\w)`, exact ? 'g' : 'gi')
    }))
  }
  return cache.get(label)
}
export const SKILL_NAMES = Object.keys(SKILLS)
