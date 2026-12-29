import { useState } from 'react'
import { Menu, X } from 'lucide-react'
import { useStore } from '../lib/store.jsx'
import { Logo, cx } from '../components/ui.jsx'
import { VerifyBar } from './ServerSignIn.jsx'
import Toast from '../components/Toast.jsx'

const LINKS = [['home', 'Home'], ['resume-builder', 'Resume Builder'], ['blogs', 'Blogs'], ['about', 'About Us'], ['jobs', 'Jobs']]
export const homeOf = { applicant: ['applications', 'My applications'], company: ['shortlist', 'Dashboard'], publisher: ['posts', 'Dashboard'], admin: ['admin', 'Dashboard'] }

export default function SiteLayout({ current, children }) {
  const { me, signOut } = useStore()
  const [open, setOpen] = useState(false)
  const link = ([id, label]) => <a key={id} href={`#${id}`} onClick={() => setOpen(false)} aria-current={current === id ? 'page' : undefined} className={cx('min-h-11 inline-flex items-center px-3 font-medium border-b-3 transition', current === id ? 'border-orange text-white' : 'border-transparent text-white/85 hover:text-white hover:border-mint')}>{label}</a>
  const account = me ? <>{link(homeOf[me.kind])}<button className="btn border border-white/40 text-white hover:bg-white hover:text-pen" onClick={signOut}>Log out</button></>
    : <a href="#sign-in" onClick={() => setOpen(false)} className="btn bg-white text-pen hover:bg-mint">Log in or sign up</a>
  return <div className="min-h-dvh flex flex-col">
    <header className="bg-pen text-white sticky top-0 z-30"><div className="wrap flex items-center gap-4 py-2.5">
      <a href="#home" className="mr-auto rounded-md"><Logo white className="h-13" /></a>
      <nav aria-label="Main" className="hidden lg:flex items-center gap-1">{LINKS.map(link)}</nav>
      <div className="hidden lg:flex items-center gap-2 ml-4">{account}</div>
      <button className="lg:hidden btn px-3 text-white hover:bg-white/10" aria-expanded={open} aria-label="Menu" onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button></div>
      {open && <nav aria-label="Main" className="lg:hidden wrap pb-4 grid justify-items-start gap-1">{LINKS.map(link)}{account}</nav>}
    </header>
    <VerifyBar />
    <main className="grow">{children}</main>
    <footer className="bg-pen text-white"><div className="wrap py-12 grid justify-items-center gap-6 text-center">
      <span className="split text-4xl sm:text-5xl"><span aria-hidden="true">ResumEase</span><span>ResumEase</span></span>
      <nav aria-label="Footer" className="flex flex-wrap justify-center gap-x-6">{[...LINKS, ['services', 'Services'], ['pricing', 'Pricing'], ['contact', 'Contact Us']].map(([id, l]) => <a key={id} href={`#${id}`} className="min-h-11 inline-flex items-center text-white/85 hover:text-white hover:underline underline-offset-4 decoration-orange decoration-2">{l}</a>)}</nav>
      <p className="text-white/75 text-sm">Built by Hadia Shahid, Muhammad Nafeel, Muhammad Zeeshan and Tahir Shafique</p>
      <p className="text-white/75 text-sm">Copyright © 2026 ResumEase</p></div></footer>
    <Toast />
  </div>
}
export function PageHead({ title, children }) {
  return <div className="bg-visor text-white"><div className="wrap py-10 sm:py-14"><h1 className="text-4xl sm:text-5xl">{title}</h1>{children && <div className="mt-3 text-lg text-white/85 max-w-2xl">{children}</div>}</div></div>
}
