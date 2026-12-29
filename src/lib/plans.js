// Prices and limits live in shared/plans.json, which the server reads too. null means no limit.
import raw from '../../shared/plans.json' with { type: 'json' }
const CORE = ['Job posting', 'Interview preparation blogs', 'Automatic shortlisting', 'Interview scheduling']
export const PLANS = raw.map((p) => ({ ...p, roles: p.roles ?? Infinity, cvs: p.cvs ?? Infinity,
  points: [p.roles ? `${p.roles} jobs, ${p.cvs} CVs each` : 'Unlimited jobs and CVs', ...CORE, ...(p.drafts ? ['Interview questions and message drafts'] : []), ...(p.logExport ? ['Decision log export'] : [])] }))
export const planOf = (id) => PLANS.find((p) => p.id === id) ?? PLANS[0]
