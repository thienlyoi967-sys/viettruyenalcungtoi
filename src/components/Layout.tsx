import { useEffect, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { Home, PenLine, Bot, Library, FolderOpen, BarChart3, Settings, HelpCircle, Search, Moon, Sun, Bell, Crown, ChevronDown, Menu, LogOut } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { listDocs, listNotifications, markNotificationsRead } from '../lib/api'
import type { Doc } from '../lib/types'
import { cx } from '../lib/utils'

const NAV = [
  { to: '/', label: 'Trang Chủ', icon: Home, end: true }, { to: '/soan-thao', label: 'Trình Soạn Thảo', icon: PenLine },
  { to: '/tro-ly-ai', label: 'Trợ Lý AI', icon: Bot }, { to: '/thu-vien', label: 'Thư Viện', icon: Library },
  { to: '/du-an', label: 'Dự Án Của Tôi', icon: FolderOpen }, { to: '/thong-ke', label: 'Thống Kê', icon: BarChart3 },
  { to: '/cai-dat', label: 'Cài Đặt', icon: Settings }, { to: '/tro-giup', label: 'Trợ Giúp', icon: HelpCircle }
]

export default function Layout() {
  const { profile, settings, saveSettings, signOut } = useAuth()
  const nav = useNavigate()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [docs, setDocs] = useState<Doc[]>([])
  const [bell, setBell] = useState(false)
  const [notes, setNotes] = useState<{ id: string; text: string; read: boolean }[]>([])
  const [menu, setMenu] = useState(false)

  useEffect(() => { listNotifications().then(setNotes).catch(() => {}) }, [])
  useEffect(() => { if (q && !docs.length) listDocs().then(setDocs).catch(() => {}) }, [q, docs.length])
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); document.getElementById('gsearch')?.focus() } }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  }, [])
  const hits = q ? docs.filter(d => (d.title + ' ' + d.tags.join(' ')).toLowerCase().includes(q.toLowerCase())).slice(0, 6) : []
  const dark = document.documentElement.dataset.theme === 'dark'
  const unread = notes.filter(n => !n.read).length

  return (
    <div className="grid h-full grid-cols-1 lg:grid-cols-[208px_minmax(0,1fr)]">
      {open && <div className="fixed inset-0 z-30 bg-black/60 lg:hidden" onClick={() => setOpen(false)} />}
      <aside className={cx('side z-40 flex flex-col gap-1.5 overflow-y-auto border-r p-3 transition-transform max-lg:fixed max-lg:inset-y-0 max-lg:left-0 max-lg:w-[260px]', open ? '' : 'max-lg:-translate-x-full')} style={{ background: 'linear-gradient(180deg,rgba(8,12,38,.97),rgba(10,14,46,.95))', borderColor: 'var(--line)' }}>
        <button onClick={() => { nav('/'); setOpen(false) }} aria-label="Trang chủ" className="mb-2"><img src="/img/logo.jpg" alt="Conan Writer" className="w-full rounded-lg" style={{ mixBlendMode: 'screen' }} /></button>
        <nav className="flex flex-col gap-1">
          {NAV.map(n => (
            <NavLink key={n.to} to={n.to} end={n.end} onClick={() => setOpen(false)}
              className={({ isActive }) => cx('flex min-h-[42px] items-center gap-3 rounded-xl px-3 text-[14px] font-medium transition', isActive ? 'text-white shadow-glow' : 'text-[#aab3e6] hover:bg-white/5')}
              style={({ isActive }) => isActive ? { background: 'linear-gradient(90deg,var(--accent),#3b82f6)' } : undefined}>
              <n.icon size={19} />{n.label}
            </NavLink>
          ))}
        </nav>
        <button onClick={() => nav('/tro-ly-ai')} className="mt-auto overflow-hidden rounded-2xl border border-neon-500/60 shadow-glow" aria-label="Khám phá"><img src="/img/promo.jpg" alt="Sáng tạo không giới hạn cùng Conan Writer" className="block w-full" /></button>
        <div className="relative">
          <button onClick={() => setMenu(m => !m)} className="flex w-full items-center gap-3 rounded-xl border p-2.5 text-left" style={{ borderColor: 'var(--line)', background: 'var(--panel)' }} aria-haspopup="menu" aria-expanded={menu}>
            <img src={profile?.avatar_url || '/img/avatar.jpg'} alt="" className="h-10 w-10 rounded-full object-cover" />
            <span className="min-w-0 flex-1"><b className="block truncate text-[14px]">{profile?.display_name || 'Tác giả'}</b><span className="rounded-md bg-sky2-500/15 px-1.5 text-[11px] text-sky-300">Tác giả</span></span>
            <ChevronDown size={18} className="muted" />
          </button>
          {menu && (
            <div role="menu" className="absolute bottom-full left-0 right-0 mb-2 rounded-xl border p-1 shadow-glow" style={{ background: 'var(--solid)', borderColor: 'var(--line)' }}>
              <button role="menuitem" className="flex w-full items-center gap-2 rounded-lg px-3 py-2 hover:bg-white/10" onClick={() => { setMenu(false); nav('/cai-dat') }}><Settings size={16} />Cài đặt</button>
              <button role="menuitem" className="flex w-full items-center gap-2 rounded-lg px-3 py-2 hover:bg-white/10" onClick={signOut}><LogOut size={16} />Đăng xuất</button>
            </div>
          )}
        </div>
      </aside>

      <main className="relative flex min-h-0 min-w-0 flex-col">
        <header className="no-print pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center gap-2.5 px-5 py-3">
          <button className="pointer-events-auto grid h-11 w-11 place-items-center rounded-full border lg:hidden" style={{ borderColor: 'var(--line)', background: 'var(--panel)' }} onClick={() => setOpen(true)} aria-label="Mở menu"><Menu size={20} /></button>
          <div className="pointer-events-auto relative max-w-[560px] flex-1">
            <Search size={19} className="muted absolute left-3.5 top-3" />
            <input id="gsearch" value={q} onChange={e => setQ(e.target.value)} placeholder="Tìm kiếm tác phẩm, dự án... (Ctrl + K)" aria-label="Tìm kiếm" className="inp !rounded-2xl !pl-11 backdrop-blur" />
            {hits.length > 0 && (
              <div className="absolute inset-x-0 top-12 rounded-xl border p-1.5 shadow-glow" style={{ background: 'var(--solid)', borderColor: 'var(--line)' }}>
                {hits.map(d => <button key={d.id} className="block w-full rounded-lg px-3 py-2 text-left hover:bg-white/10" onClick={() => { setQ(''); nav(`/soan-thao/${d.id}`) }}>{d.title}</button>)}
              </div>
            )}
          </div>
          <span className="flex-1" />
          <button className="pointer-events-auto grid h-11 w-11 place-items-center rounded-full border" style={{ borderColor: 'var(--line)', background: 'var(--panel)' }} onClick={() => saveSettings({ theme: dark ? 'light' : 'dark' })} aria-label="Đổi giao diện sáng/tối">{dark ? <Moon size={20} /> : <Sun size={20} />}</button>
          <div className="pointer-events-auto relative">
            <button className="relative grid h-11 w-11 place-items-center rounded-full border" style={{ borderColor: 'var(--line)', background: 'var(--panel)' }} onClick={() => { setBell(b => !b); if (unread) { markNotificationsRead(); setNotes(n => n.map(x => ({ ...x, read: true }))) } }} aria-label="Thông báo">
              <Bell size={20} />{unread > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-rose-500 text-[11px] font-bold text-white">{unread}</span>}
            </button>
            {bell && <div className="absolute right-0 top-12 w-72 rounded-xl border p-2 shadow-glow" style={{ background: 'var(--solid)', borderColor: 'var(--line)' }}>
              {notes.length ? notes.map(n => <p key={n.id} className="rounded-lg px-3 py-2 text-[13px] hover:bg-white/5">{n.text}</p>) : <p className="muted p-3 text-[13px]">Chưa có thông báo.</p>}</div>}
          </div>
          <button className="pointer-events-auto hidden h-11 w-11 place-items-center rounded-full border border-amber-400/50 text-amber-300 sm:grid" style={{ background: 'var(--panel)' }} onClick={() => nav('/thong-ke')} aria-label="Huy hiệu và thành tựu"><Crown size={20} /></button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-6"><Outlet /></div>
      </main>
    </div>
  )
}
