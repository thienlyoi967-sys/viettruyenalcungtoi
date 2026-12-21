import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Bot, Zap, Wand2, ShieldCheck, Lightbulb, FileText, PenLine, Sparkles, BookOpen, Feather, Palette, MoreHorizontal, Send, Trash2, MessageSquare, Plus } from 'lucide-react'
import { Banner, Spinner, useToast } from '../components/ui'
import { useAuth } from '../lib/auth'
import { addMessage, askAI, deleteConversation, listConversations, listMessages, newConversation } from '../lib/api'
import type { Conversation, Message } from '../lib/types'
import { rel } from '../lib/utils'

const TOOLS = [
  { t: 'idea', i: Lightbulb, n: 'Phát triển ý tưởng', s: 'Khơi nguồn cảm hứng', p: 'Giúp tôi phát triển ý tưởng cho: ' }, { t: 'outline', i: FileText, n: 'Xây dựng dàn ý', s: 'Lập kế hoạch bài viết', p: 'Lập dàn ý chi tiết cho: ' },
  { t: 'write', i: PenLine, n: 'Viết nội dung', s: 'Mở bài, thân bài, kết bài', p: 'Viết nội dung về: ' }, { t: 'improve', i: Sparkles, n: 'Sửa lỗi & Cải thiện văn bản', s: 'Ngữ pháp, diễn đạt', p: 'Sửa lỗi và cải thiện đoạn văn sau:\n' },
  { t: 'analyze', i: BookOpen, n: 'Phân tích văn bản', s: 'Hiểu sâu nội dung', p: 'Phân tích đoạn văn sau:\n' }, { t: 'continue', i: Feather, n: 'Viết tiếp đoạn', s: 'Tiếp nối câu chuyện', p: 'Viết tiếp đoạn sau:\n' },
  { t: 'write', i: Palette, n: 'Thay đổi phong cách', s: 'Thơ, hiện đại, cổ điển...', p: 'Viết lại đoạn sau theo phong cách (nêu phong cách):\n' }, { t: 'plot', i: MoreHorizontal, n: 'Khám phá thêm', s: 'Gợi ý cốt truyện', p: 'Gợi ý cốt truyện cho: ' }
]
const QUICK = ['Viết một đoạn văn miêu tả biển', 'Xây dựng cốt truyện fantasy', 'Sửa lỗi chính tả', 'Phát triển nhân vật chính', 'Viết mở bài nghị luận']

export default function AIPage() {
  const { profile, settings } = useAuth(); const toast = useToast(); const loc = useLocation()
  const [convs, setConvs] = useState<Conversation[] | null>(null); const [cid, setCid] = useState<string | null>(null); const [msgs, setMsgs] = useState<Message[]>([])
  const [text, setText] = useState(''); const [task, setTask] = useState('chat'); const [busy, setBusy] = useState(false); const [mode, setMode] = useState('Hỗ trợ sáng tác')
  const end = useRef<HTMLDivElement>(null); const sent = useRef(false)
  useEffect(() => { listConversations().then(setConvs).catch(() => setConvs([])) }, [])
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }) }, [msgs.length, busy])
  useEffect(() => { // đến từ Trang chủ / Trợ lý
    const s = loc.state as { task?: string; prompt?: string } | null
    if (s && !sent.current) { sent.current = true; if (s.prompt) send(s.prompt, s.task || 'chat'); else if (s.task) { const t = TOOLS.find(x => x.t === s.task); if (t) { setTask(t.t); setText(t.p) } } }
  }, []) // eslint-disable-line

  async function open(id: string) { setCid(id); try { setMsgs(await listMessages(id)) } catch (e) { toast((e as Error).message, 'err') } }
  async function send(content = text, t = task) {
    content = content.trim(); if (!content || busy) return
    setText(''); setBusy(true)
    const tmp: Message = { id: 'tmp' + Date.now(), role: 'user', content, created_at: new Date().toISOString() }; setMsgs(m => [...m, tmp])
    try {
      let id = cid; if (!id) { const c = await newConversation(content); id = c.id; setCid(id); setConvs(l => [c, ...(l || [])]) }
      await addMessage(id, 'user', content)
      const r = await askAI({ task: t, prompt: content, history: msgs.map(m => ({ role: m.role, content: m.content })), style: settings.ai_style, lang: settings.ai_lang })
      await addMessage(id, 'assistant', r.text); setMsgs(m => [...m, { id: 'a' + Date.now(), role: 'assistant', content: r.text, created_at: new Date().toISOString() }]); setTask('chat')
    } catch (e) { toast((e as Error).message, 'err'); setMsgs(m => m.filter(x => x.id !== tmp.id)); setText(content) } finally { setBusy(false) }
  }
  if (!convs) return <Spinner />
  return (
    <div className="space-y-4">
      <Banner img="b-ai" tall title="Trợ Lý AI" sub="Người bạn đồng hành đắc lực trên hành trình sáng tác của bạn!" icon={<Sparkles size={34} />} />
      <div className="-mt-14 relative z-10 grid gap-3 sm:grid-cols-3">{[[Zap, 'Hỗ trợ sáng tác', 'mọi lúc, mọi nơi'], [Wand2, 'Gợi ý thông minh', 'theo ngữ cảnh'], [ShieldCheck, 'An toàn & bảo mật', 'dữ liệu của bạn']].map(([I, a, b]) => { const Ic = I as typeof Zap; return <div key={a as string} className="card flex items-center gap-3 !py-3"><span className="grid h-10 w-10 place-items-center rounded-full bg-neon-500/25"><Ic size={19} className="text-amber-300" /></span><span><b className="block">{a as string}</b><span className="muted text-[12px]">{b as string}</span></span></div> })}</div>
      <div className="grid gap-3 xl:grid-cols-[262px_minmax(0,1fr)_238px]">
        <section className="card"><h3 className="mb-3 flex items-center gap-2 font-bold text-neon-300"><Sparkles size={17} />Các tính năng AI phổ biến</h3>
          <div className="grid grid-cols-2 gap-2">{TOOLS.map((t, i) => <button key={i} className="rounded-xl border p-2.5 text-left transition hover:-translate-y-0.5 hover:shadow-glow" style={{ borderColor: 'var(--line)', background: 'rgba(60,70,150,.25)' }} onClick={() => { setTask(t.t); setText(t.p); document.getElementById('aiIn')?.focus() }}><t.i size={22} className="mb-1 text-sky-300" /><b className="block text-[13px] leading-tight">{t.n}</b><span className="muted text-[11.5px]">{t.s}</span></button>)}</div></section>
        <section className="card flex min-h-[440px] flex-col">
          <div className="flex-1 space-y-3 overflow-auto pr-1" aria-live="polite">
            <div className="flex items-start gap-3"><img src="/img/robot.jpg" alt="" className="h-12 w-12 rounded-full object-cover" style={{ mixBlendMode: 'screen' }} /><div className="rounded-2xl px-4 py-3" style={{ background: 'rgba(60,70,150,.5)' }}><b>Xin chào, {profile?.display_name}! 👋</b><br />Bạn cần mình hỗ trợ gì hôm nay?</div></div>
            {!msgs.length && <div><p className="mb-2 text-[13px] text-amber-300">✦ Gợi ý nhanh:</p><div className="flex flex-wrap gap-2">{QUICK.map(q => <button key={q} className="chip" onClick={() => send(q)}>{q}</button>)}</div></div>}
            {msgs.map(m => <div key={m.id} className={m.role === 'user' ? 'flex justify-end' : 'flex'}><div className="max-w-[88%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-[14px]" style={{ background: m.role === 'user' ? 'linear-gradient(135deg,var(--accent),#3b82f6)' : 'rgba(60,70,150,.45)', color: m.role === 'user' ? '#fff' : undefined }}>{m.content}{m.role === 'assistant' && <button className="mt-1.5 block text-[12px] text-sky-300" onClick={() => navigator.clipboard.writeText(m.content).then(() => toast('Đã sao chép.'))}>Sao chép</button>}</div></div>)}
            {busy && <p className="muted text-[13px]">AI đang viết…</p>}<div ref={end} /></div>
          <form className="mt-3 rounded-xl border p-2" style={{ borderColor: 'var(--line)' }} onSubmit={e => { e.preventDefault(); send() }}>
            <textarea id="aiIn" value={text} maxLength={2000} rows={3} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }} placeholder="Nhập yêu cầu của bạn... (ví dụ: Viết cho tôi một đoạn văn về ước mơ)" className="w-full resize-none bg-transparent p-1.5 outline-none" aria-label="Yêu cầu cho AI" />
            <div className="flex items-center gap-2"><select className="inp !w-auto" value={mode} onChange={e => { setMode(e.target.value); setTask(({ 'Hỗ trợ sáng tác': 'chat', 'Sửa lỗi': 'fix', 'Phân tích': 'analyze' } as Record<string, string>)[e.target.value] || 'chat') }} aria-label="Chế độ"><option>Hỗ trợ sáng tác</option><option>Sửa lỗi</option><option>Phân tích</option></select><span className="muted ml-auto text-[12px]">{text.length} / 2000</span><button className="btn btn-pri !px-3" disabled={busy || !text.trim()} aria-label="Gửi"><Send size={18} /></button></div></form>
        </section>
        <aside className="space-y-3">
          <section className="card"><div className="mb-2 flex items-center"><h3 className="flex flex-1 items-center gap-2 font-bold"><MessageSquare size={16} />Lịch sử trò chuyện</h3><button className="text-sky-300" onClick={() => { setCid(null); setMsgs([]) }} aria-label="Cuộc trò chuyện mới"><Plus size={18} /></button></div>
            {convs.length ? convs.slice(0, 8).map(c => <div key={c.id} className="group flex items-center gap-1 rounded-lg hover:bg-white/5"><button className="min-w-0 flex-1 p-2 text-left" onClick={() => open(c.id)}><b className="block truncate text-[13px]">{c.title}</b><span className="muted text-[11.5px]">{rel(c.updated_at)}</span></button><button className="p-2 opacity-60 hover:opacity-100" aria-label="Xóa" onClick={async () => { await deleteConversation(c.id); setConvs(l => (l || []).filter(x => x.id !== c.id)); if (cid === c.id) { setCid(null); setMsgs([]) } }}><Trash2 size={14} /></button></div>) : <p className="muted text-[12.5px]">Chưa có cuộc trò chuyện nào.</p>}</section>
          <button className="block w-full overflow-hidden rounded-2xl" onClick={() => document.getElementById('aiIn')?.focus()}><img src="/img/promo-ai.jpg" alt="Khám phá giới hạn sáng tạo của bạn" className="w-full" /></button>
          <section className="card text-[13px]"><b>Trạng thái AI</b><p className="mt-1 flex items-center gap-2"><i className="h-2 w-2 rounded-full bg-emerald-400" />Sẵn sàng</p><p className="muted mt-1">Gửi qua cổng bảo mật của máy chủ.</p></section>
        </aside>
      </div>
    </div>
  )
}
