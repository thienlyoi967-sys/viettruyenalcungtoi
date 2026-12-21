import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PenLine, Bot, Library, BarChart3, ArrowRight, Play, Send, Star, Feather, FileText, Trophy, Plus, FolderOpen, Settings, HelpCircle, Sparkles } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { listDocs, sessionsSince, wordsByDay } from '../lib/api'
import { TYPE_LABEL, STATUS_LABEL, type Doc, type Session } from '../lib/types'
import { fmtN, fmtDate, cx } from '../lib/utils'
import { Spinner } from '../components/ui'
import { statusColor } from '../components/forms'
import { LineChart } from '../components/charts'

const CHIPS = [['Phát triển ý tưởng', 'idea'], ['Viết tiếp đoạn', 'continue'], ['Sửa lỗi chính tả', 'fix'], ['Gợi ý cốt truyện', 'plot'], ['Phân tích văn bản', 'analyze'], ['Cải thiện diễn đạt', 'improve']]

export default function HomePage() {
  const nav = useNavigate(); const { profile } = useAuth()
  const [docs, setDocs] = useState<Doc[] | null>(null); const [ses, setSes] = useState<Session[]>([]); const [range, setRange] = useState(7); const [q, setQ] = useState('')
  useEffect(() => { listDocs().then(setDocs).catch(() => setDocs([])) }, [])
  useEffect(() => { sessionsSince(range).then(setSes).catch(() => setSes([])) }, [range])
  if (!docs) return <Spinner />
  const total = docs.reduce((a, d) => a + d.word_count, 0); const goalDocs = docs.filter(d => d.goal_words > 0)
  const prog = goalDocs.length ? Math.round(goalDocs.reduce((a, d) => a + Math.min(1, d.word_count / d.goal_words), 0) / goalDocs.length * 100) : 0
  const ask = (task: string, prompt = '') => nav('/tro-ly-ai', { state: { task, prompt } })

  return (
    <div className="space-y-4">
      <section className="relative -mx-5 overflow-hidden" style={{ minHeight: 310, background: 'linear-gradient(180deg,#0a0c3a,#101358)' }}>
        <img src="/img/b-home.jpg" alt="" className="absolute right-0 top-0 h-full w-auto max-w-none" style={{ WebkitMaskImage: 'linear-gradient(90deg,transparent,#000 25%)', maskImage: 'linear-gradient(90deg,transparent,#000 25%)' }} />
        <div className="absolute inset-x-0 bottom-0 h-1/4" style={{ background: 'linear-gradient(transparent,var(--bg))' }} />
        <div className="relative z-10 max-w-[560px] px-6 pb-8 pt-20">
          <div className="flex items-center gap-3"><img src="/img/quill.jpg" alt="" className="h-20" style={{ mixBlendMode: 'screen' }} /><div><h1 className="text-5xl font-extrabold italic text-white">CONAN WRITER</h1><p className="font-script text-3xl text-[#e5e0ff]">Creative Beyond Imagination ✨</p></div></div>
          <p className="mt-4 text-[#dfe3ff]">Nơi trí tưởng tượng gặp gỡ công nghệ AI, biến những ý tưởng thành tác phẩm tuyệt vời{profile ? `, ${profile.display_name}` : ''}.</p>
          <div className="mt-5 flex flex-wrap gap-3"><button className="btn btn-pri" onClick={() => nav('/soan-thao')}>Bắt đầu viết ngay <ArrowRight size={17} /></button><button className="btn" onClick={() => nav('/tro-giup')}><Play size={16} />Khám phá tính năng</button></div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[[PenLine, 'Viết thủ công', 'Tự do sáng tác, chỉnh sửa', '/soan-thao'], [Bot, 'Hỗ trợ AI', 'Phát triển ý tưởng, viết tiếp', '/tro-ly-ai'], [Library, 'Quản lý tác phẩm', 'Lưu trữ, phân loại dễ dàng', '/thu-vien'], [BarChart3, 'Thống kê thông minh', 'Theo dõi tiến độ sáng tác', '/thong-ke']].map(([I, t, s, to]) => {
          const Ic = I as typeof PenLine; return <button key={t as string} onClick={() => nav(to as string)} className="card flex items-center gap-3 text-left transition hover:-translate-y-0.5 hover:shadow-glow"><Ic size={34} className="flex-none text-sky-300" /><span className="min-w-0 flex-1"><b className="block">{t as string}</b><span className="muted text-[12.5px]">{s as string}</span></span><ArrowRight size={16} className="muted" /></button>
        })}
      </div>

      <div className="grid gap-3 xl:grid-cols-[1.15fr_1fr_.95fr]">
        <section className="card"><div className="mb-3 flex items-center"><h3 className="flex flex-1 items-center gap-2 font-bold"><Star size={18} className="text-amber-300" />Tác phẩm gần đây</h3><button className="text-[13px] text-sky-300" onClick={() => nav('/thu-vien')}>Xem tất cả →</button></div>
          {docs.length ? docs.slice(0, 3).map(d => <button key={d.id} onClick={() => nav(`/soan-thao/${d.id}`)} className="flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-white/5"><img src={`/img/${d.cover_key}.jpg`} alt="" className="h-12 w-[72px] flex-none rounded-lg object-cover" /><span className="min-w-0 flex-1"><b className="block truncate">{d.title}</b><span className="muted text-[12px]">{TYPE_LABEL[d.type]} • Cập nhật: {fmtDate(d.updated_at)}</span></span><span className={cx('badge', statusColor(d.status))}>{STATUS_LABEL[d.status]}</span></button>)
            : <p className="muted py-6 text-center text-[13px]">Chưa có tác phẩm. <button className="text-sky-300" onClick={() => nav('/soan-thao')}>Tạo tác phẩm đầu tiên</button></p>}</section>
        <section className="card"><div className="mb-2 flex items-center"><h3 className="flex flex-1 items-center gap-2 font-bold"><BarChart3 size={18} className="text-neon-300" />Thống kê của bạn</h3><select className="inp !w-auto !min-h-[30px] !py-0 text-[12px]" value={range} onChange={e => setRange(+e.target.value)} aria-label="Khoảng thời gian"><option value={7}>Tuần này</option><option value={30}>Tháng này</option></select></div>
          <div className="grid grid-cols-3 text-center"><div><Feather className="mx-auto text-sky-300" /><b className="block text-2xl">{docs.length}</b><span className="muted text-[12px]">Tác phẩm</span></div><div><FileText className="mx-auto text-sky-300" /><b className="block text-2xl">{fmtN(total)}</b><span className="muted text-[12px]">Từ đã viết</span></div><div><Trophy className="mx-auto text-amber-300" /><b className="block text-2xl">{prog}%</b><span className="muted text-[12px]">Tiến độ mục tiêu</span></div></div>
          <div className="mt-2"><LineChart data={wordsByDay(ses, range)} /></div></section>
        <section className="card space-y-2"><div className="flex items-center"><h3 className="flex flex-1 items-center gap-2 font-bold"><Sparkles size={18} className="text-neon-300" />AI Assistant</h3></div>
          <div className="flex items-start gap-2"><img src="/img/robot.jpg" alt="" className="h-10 rounded-full" style={{ mixBlendMode: 'screen' }} /><p className="rounded-xl px-3 py-2 text-[13px]" style={{ background: 'rgba(60,70,150,.4)' }}>Xin chào{profile ? ` ${profile.display_name}` : ''}! Bạn muốn mình hỗ trợ gì hôm nay?</p></div>
          <div className="grid grid-cols-2 gap-2">{CHIPS.map(([l, t]) => <button key={t} className="chip !justify-start" onClick={() => ask(t)}>{l}</button>)}</div>
          <button className="block w-full overflow-hidden rounded-xl" onClick={() => nav('/tro-ly-ai')}><img src="/img/promo-ai.jpg" alt="Cùng AI, viết nên những câu chuyện tuyệt vời" className="w-full" /></button></section>
      </div>

      <div className="grid gap-3 xl:grid-cols-[2fr_1fr]">
        <form className="card flex items-center gap-3" onSubmit={e => { e.preventDefault(); if (q.trim()) ask('chat', q) }}>
          <div className="min-w-0 flex-1"><h3 className="font-bold">Trợ lý AI – Người bạn đồng hành trong sáng tác</h3><p className="muted text-[12.5px]">Hỏi ý tưởng, yêu cầu viết, hoặc chỉnh sửa bài viết của bạn ngay bây giờ!</p>
            <div className="relative mt-2"><input className="inp !rounded-full !pr-12" placeholder="Ví dụ: Viết mở bài cho truyện về tình bạn..." value={q} maxLength={1500} onChange={e => setQ(e.target.value)} aria-label="Hỏi trợ lý AI" /><button className="absolute right-1 top-1 grid h-9 w-9 place-items-center rounded-full btn-pri" aria-label="Gửi"><Send size={16} /></button></div></div>
          <img src="/img/robot.jpg" alt="" className="hidden h-24 md:block" style={{ mixBlendMode: 'screen' }} /></form>
        <section className="card"><h3 className="mb-2 font-bold">Lối tắt nhanh</h3><div className="grid grid-cols-4 gap-2 text-center text-[12px]">{[[Plus, 'Tạo dự án mới', '/du-an'], [FolderOpen, 'Thư viện của tôi', '/thu-vien'], [Settings, 'Cài đặt', '/cai-dat'], [HelpCircle, 'Trợ giúp', '/tro-giup']].map(([I, l, to]) => { const Ic = I as typeof Plus; return <button key={l as string} onClick={() => nav(to as string)} className="space-y-1 rounded-xl p-1.5 hover:bg-white/5"><span className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-neon-500/30"><Ic size={18} /></span>{l as string}</button> })}</div></section>
      </div>
    </div>
  )
}
