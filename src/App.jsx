import { useEffect, useState } from 'react'
import { StoreProvider, useStore } from './lib/store.jsx'
import MouseTrail from './components/MouseTrail.jsx'
import SiteLayout from './site/SiteLayout.jsx'
import Home from './site/Home.jsx'
import { Jobs, JobPage, Apply, Result, Applications } from './site/Jobs.jsx'
import ResumeBuilder from './site/ResumeBuilder.jsx'
import { Blogs, BlogPage } from './site/Blogs.jsx'
import { About, SearchResults, NotFound, Checkout } from './site/Pages.jsx'
import { ResetPassword, VerifyEmail } from './site/ServerSignIn.jsx'
import { SERVER } from './lib/api.js'
import { Wave } from './components/ui.jsx'
import SignIn from './site/SignIn.jsx'
import Console, { SCREENS } from './app/Console.jsx'

const HOME = ['', 'home', 'process', 'services', 'pricing', 'contact'] // sections of the home page
const SITE = { jobs: Jobs, 'resume-builder': ResumeBuilder, blogs: Blogs, about: About, search: SearchResults, checkout: Checkout, 'sign-in': SignIn, applications: Applications }
const WITH_ID = { reset: ResetPassword, verify: VerifyEmail, job: JobPage, apply: Apply, result: Result, blog: BlogPage }

function Router() {
  const { state, problem, boot } = useStore()
  const [hash, setHash] = useState(() => location.hash.slice(1))
  useEffect(() => { const on = () => setHash(location.hash.slice(1)); addEventListener('hashchange', on); return () => removeEventListener('hashchange', on) }, [])
  const home = HOME.includes(hash)
  useEffect(() => { if (home && hash && hash !== 'home') document.getElementById(hash)?.scrollIntoView(); else scrollTo({ top: 0, behavior: 'instant' }) }, [hash, home])
  const [, kind, id] = /^(job|apply|result|blog|reset|verify)-(.+)$/.exec(hash) ?? []
  if (SERVER && !state.ready) return <div className="min-h-dvh bg-pen text-white grid place-content-center justify-items-center gap-4 text-center p-6"><Wave className="text-5xl sm:text-7xl" />{problem && <><p role="alert">{problem}</p><button className="btn btn-main" onClick={boot}>Try again</button></>}</div>
  const screen = SCREENS.find((s) => s.id === hash || (s.id === 'post' && hash.startsWith('post-')))
  let page
  if (screen) page = <Console screen={screen} hash={hash} />
  else { const View = home ? Home : kind ? WITH_ID[kind] : SITE[hash] ?? NotFound; page = <SiteLayout current={kind === 'job' || kind === 'apply' ? 'jobs' : kind === 'blog' ? 'blogs' : home ? 'home' : hash}><View id={id} key={home ? "home" : hash} /></SiteLayout> }
  return <>{page}{SERVER && problem && <p role="status" className="fixed top-0 inset-x-0 z-50 bg-orange text-pen text-center font-semibold py-1.5">{problem}</p>}{state.trail && <MouseTrail />}</>
}
export default function App() { return <StoreProvider><Router /></StoreProvider> }
