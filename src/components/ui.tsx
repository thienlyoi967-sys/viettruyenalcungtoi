import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X } from 'lucide-react'
import { cx } from '../lib/utils'

/* ---------- Toast ---------- */
type T = { id: number; text: string; kind: 'ok' | 'err' }
const TC = createContext<(text: string, kind?: 'ok' | 'err') => void>(() => {})
export const useToast = () => useContext(TC)
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, set] = useState<T[]>([])
  const push = useCallback((text: string, kind: 'ok' | 'err' = 'ok') => {
    const id = Date.now() + Math.random(); set(a => [...a, { id, text, kind }]); setTimeout(() => set(a => a.filter(x => x.id !== id)), 3500)
  }, [])
  return (
    <TC.Provider value={push}>
      {children}
      <div className="fixed bottom-4 right-4 z-[200] flex flex-col gap-2" aria-live="polite">
        <AnimatePresence>
          {items.map(t => (
            <motion.div key={t.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              className={cx('max-w-sm rounded-xl border px-4 py-3 text-sm shadow-glow', t.kind === 'err' ? 'border-red-400 bg-red-950/90' : 'border-neon-500 bg-ink-800/95')}>{t.text}</motion.div>
          ))}
        </AnimatePresence>
      </div>
    </TC.Provider>
  )
}

/* ---------- Modal ---------- */
export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => { const f = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); addEventListener('keydown', f); return () => removeEventListener('keydown', f) }, [onClose])
  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-black/60 p-4 backdrop-blur-sm" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <motion.div role="dialog" aria-modal="true" aria-label={title} initial={{ opacity: 0, scale: .96 }} animate={{ opacity: 1, scale: 1 }}
        className={cx('card relative max-h-[90vh] w-full overflow-auto !bg-ink-800', wide ? 'max-w-3xl' : 'max-w-lg')} style={{ background: 'var(--solid)' }}>
        <button className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-lg hover:bg-white/10" onClick={onClose} aria-label="Đóng"><X size={20} /></button>
        <h2 className="mb-3 pr-10 text-lg font-bold">{title}</h2>
        {children}
      </motion.div>
    </div>
  )
}

export function Confirm({ text, onYes, onNo, danger }: { text: string; onYes: () => void; onNo: () => void; danger?: boolean }) {
  return (
    <Modal title="Xác nhận" onClose={onNo}>
      <p className="muted mb-4">{text}</p>
      <div className="flex justify-end gap-2"><button className="btn" onClick={onNo}>Hủy</button><button className={cx('btn', danger ? '!bg-red-600 !border-transparent text-white' : 'btn-pri')} onClick={onYes}>Đồng ý</button></div>
    </Modal>
  )
}

export function Empty({ icon, title, text, children }: { icon: ReactNode; title: string; text: string; children?: ReactNode }) {
  return <div className="grid place-items-center gap-2 p-8 text-center"><div className="text-neon-400 opacity-80">{icon}</div><b>{title}</b><p className="muted max-w-sm text-[13px]">{text}</p>{children}</div>
}

export const Spinner = () => <div className="grid h-full place-items-center p-10"><div className="h-8 w-8 animate-spin rounded-full border-2 border-neon-400 border-t-transparent" /></div>

export function Banner({ img, title, sub, icon, quote, children, tall }: { img: string; title: string; sub: string; icon?: ReactNode; quote?: string; children?: ReactNode; tall?: boolean }) {
  return (
    <section className={cx('top-banner relative -mx-5 overflow-hidden', tall ? 'h-[250px]' : 'h-[190px]')} style={{ background: 'linear-gradient(180deg,#0a0c3a,#0c1048 60%,#101358)' }}>
      <img src={`/img/${img}.jpg`} alt="" className="absolute right-[14%] top-0 h-full w-auto max-w-none" style={{ WebkitMaskImage: 'linear-gradient(90deg,transparent,#000 28%,#000 86%,transparent)', maskImage: 'linear-gradient(90deg,transparent,#000 28%,#000 86%,transparent)' }} />
      <div className="absolute inset-x-0 bottom-0 h-2/5" style={{ background: 'linear-gradient(transparent,var(--bg))' }} />
      <div className="relative z-10 flex h-full items-end gap-4 px-6 pb-9">
        {icon && <div className="grid h-16 w-16 flex-none place-items-center rounded-2xl border border-white/30 bg-gradient-to-br from-neon-500/60 to-sky2-500/40 shadow-glow">{icon}</div>}
        <div><h1 className="text-4xl font-bold leading-tight text-white">{title}</h1><p className="text-[#d3d8ff]">{sub}</p></div>
      </div>
      {quote && <div className="absolute right-7 top-16 z-10 hidden max-w-[240px] text-right font-script text-[22px] leading-tight text-[#eaecff] lg:block">{quote}</div>}
      {children && <div className="absolute bottom-10 right-6 z-10">{children}</div>}
    </section>
  )
}
