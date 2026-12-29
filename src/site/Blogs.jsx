import { useState } from 'react'
import { ArrowLeft, MessagesSquare, FileText, BriefcaseBusiness, Building2, Newspaper } from 'lucide-react'
import { useStore, uid, mail } from '../lib/store.jsx'
import { PageHead } from './SiteLayout.jsx'
import { NotFound } from './Pages.jsx'
import { Empty, Field, cx } from '../components/ui.jsx'

const LOOK = { 'c-int': ['bg-mint', MessagesSquare], 'c-cv': ['bg-yellow', FileText], 'c-job': ['bg-pink', BriefcaseBusiness], 'c-hr': ['bg-visor text-white!', Building2] }
export const when = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
/** The post's own picture, or a coloured cover for its category. */
export function Cover({ b, className }) {
  const [tone, Icon] = LOOK[b.category] ?? ['bg-mint', Newspaper]
  return b.image ? <img src={b.image} alt="" className={cx('object-cover w-full', className)} /> : <div className={cx('grid place-items-center text-pen overflow-hidden', tone, className)}><Icon size={86} strokeWidth={1} className="transition duration-300 group-hover:scale-125 group-hover:-rotate-6" aria-hidden="true" /></div>
}
export function BlogCard({ b }) {
  return <a href={`#blog-${b.id}`} className="group lift rounded-2xl overflow-hidden bg-raised border-2 border-line flex flex-col"><Cover b={b} className="h-44" /><div className="p-5 flex flex-col gap-2 grow"><h3 className="text-xl">{b.title}</h3><p className="text-soft">{b.summary}</p><span className="mt-auto pt-3 font-semibold text-blue underline underline-offset-4">Read more</span></div></a>
}
export function Blogs() {
  const { state } = useStore()
  const [cat, setCat] = useState('all')
  const all = [...state.blogs].sort((a, b) => b.at.localeCompare(a.at)), list = all.filter((b) => cat === 'all' || b.category === cat)
  return <><PageHead title="Blogs">Short reads to help you get the interview, and get through it.</PageHead><div className="wrap py-10 grid lg:grid-cols-[1fr_280px] gap-10 items-start">
    {list.length ? <div className="grid sm:grid-cols-2 gap-5">{list.map((b) => <BlogCard key={b.id} b={b} />)}</div> : <Empty title="No posts here yet">Pick another category.</Empty>}
    <aside className="grid gap-8 max-lg:order-first"><section><h2 className="text-xl mb-3">Categories</h2><div className="flex lg:grid flex-wrap gap-2">{[{ id: 'all', name: 'All posts' }, ...state.categories].map((c) => <button key={c.id} aria-pressed={cat === c.id} onClick={() => setCat(c.id)} className={cx('btn justify-between!', cat === c.id ? 'btn-pen dark:bg-tint' : 'btn-line')}>{c.name}<span className="font-normal">{c.id === 'all' ? all.length : all.filter((b) => b.category === c.id).length}</span></button>)}</div></section>
      <section className="max-lg:hidden"><h2 className="text-xl mb-3">Recent posts</h2><ul className="grid gap-3">{all.slice(0, 3).map((b) => <li key={b.id}><a className="font-semibold hover:text-blue hover:underline" href={`#blog-${b.id}`}>{b.title}</a><p className="text-sm text-soft">{when(b.at)}</p></li>)}</ul></section></aside></div></>
}
const bold = (t) => t.split(/\*\*(.+?)\*\*/g).map((x, i) => (i % 2 ? <b key={i}>{x}</b> : x))
/** Post text: "## " starts a heading, "- " a list item, **two stars** make bold. */
export function Body({ text }) {
  return <div className="grid gap-4 text-lg max-w-prose leading-relaxed">{text.split('\n').map((l, i) => { const t = l.trim(); return !t ? null : t.startsWith('## ') ? <h2 key={i} className="text-2xl mt-4">{t.slice(3)}</h2> : t.startsWith('- ') ? <p key={i} className="flex gap-3 -my-1.5"><span className="mt-3 size-2 rounded-full bg-orange shrink-0" /><span>{bold(t.slice(2))}</span></p> : <p key={i}>{bold(t)}</p> })}</div>
}
export function BlogPage({ id }) {
  const { state } = useStore()
  const b = state.blogs.find((x) => x.id === id)
  if (!b) return <NotFound />
  const all = state.comments.filter((c) => c.blogId === id)
  return <article className="wrap py-10 max-w-4xl!"><a href="#blogs" className="btn btn-quiet -ml-4 text-blue"><ArrowLeft size={18} />All blogs</a><h1 className="text-4xl sm:text-5xl mt-3 mb-3">{b.title}</h1><p className="text-soft mb-6">By {state.users.find((u) => u.id === b.by)?.name ?? 'ResumEase'}, {when(b.at)}, in {state.categories.find((c) => c.id === b.category)?.name ?? 'General'}</p><Cover b={b} className="h-56 sm:h-72 rounded-2xl mb-8" /><Body text={b.body} />
    <section className="mt-14 border-t-2 border-line pt-8"><h2 className="text-3xl mb-6">{all.length} {all.length === 1 ? 'comment' : 'comments'}</h2><Thread all={all} parent={null} blogId={id} /><h3 className="text-2xl mt-10 mb-4">Leave a comment</h3><CommentForm blogId={id} /></section></article>
}
function Thread({ all, parent, blogId }) {
  const [reply, setReply] = useState(null)
  return <ul className="grid gap-4">{all.filter((c) => c.parentId === parent).map((c) => <li key={c.id}><div className="card"><p><b>{c.name}</b> <span className="text-soft text-sm">{when(c.at)}</span></p><p className="my-2 whitespace-pre-wrap">{c.text}</p><button className="font-semibold text-blue underline underline-offset-4 min-h-9" onClick={() => setReply(reply === c.id ? null : c.id)}>{reply === c.id ? 'Cancel' : 'Reply'}</button>{reply === c.id && <CommentForm blogId={blogId} parent={c} done={() => setReply(null)} />}</div><div className="pl-5 sm:pl-10 mt-4 empty:hidden">{all.some((x) => x.parentId === c.id) && <Thread all={all} parent={c.id} blogId={blogId} />}</div></li>)}</ul>
}
function CommentForm({ blogId, parent, done }) {
  const { state, act, setToast, update, me } = useStore()
  const [f, setF] = useState({ name: me?.name ?? '', email: me?.email ?? '', text: '' })
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  return <form className="grid gap-4 mt-3" onSubmit={async (e) => { e.preventDefault(); if (state.server) { if (await act('comments/', { blogId, parentId: parent?.id ?? null, ...f })) { setToast({ text: parent ? 'Reply posted' : 'Comment posted' }); setF({ ...f, text: '' }); done?.() } return } update((s) => ({ comments: [...s.comments, { id: uid(), blogId, parentId: parent?.id ?? null, ...f, at: new Date().toISOString() }], ...(parent ? { outbox: [mail(parent.email, 'New reply to your comment', `Hello ${parent.name},\n\n${f.name} replied to your comment:\n\n${f.text}`, 'Comment'), ...s.outbox] } : {}) }), { say: parent ? 'Reply posted' : 'Comment posted' }); setF({ ...f, text: '' }); done?.() }}>
    <div className="grid sm:grid-cols-2 gap-4"><Field label="Name"><input required className="field" value={f.name} onChange={set('name')} /></Field><Field label="Email" hint="Not shown with your comment."><input required type="email" className="field" value={f.email} onChange={set('email')} /></Field></div><Field label={parent ? `Reply to ${parent.name}` : 'Comment'}><textarea required className="field min-h-24" value={f.text} onChange={set('text')} /></Field><button className="btn btn-main justify-self-start">{parent ? 'Post reply' : 'Post comment'}</button></form>
}
