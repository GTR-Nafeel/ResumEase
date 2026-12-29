import { useStore } from '../lib/store.jsx'
export default function Toast() {
  const { toast } = useStore()
  return <div role="status" className="fixed inset-x-4 bottom-4 z-40 flex justify-center pointer-events-none">
    {toast && <div className="pointer-events-auto flex items-center gap-3 rounded-xl bg-pen text-white border border-teal pl-5 pr-2 py-1.5 shadow-xl min-h-14"><span className="pr-3">{toast.text}</span>{toast.undo && <button className="btn text-yellow hover:bg-white/10" onClick={toast.undo}>Undo</button>}</div>}
  </div>
}
