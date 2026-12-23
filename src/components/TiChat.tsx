import type React from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Editor } from '@tiptap/react'
import { X, Send, Trash2, Copy, Check, Sparkles } from 'lucide-react'
import { Modal, useToast } from './ui'
import { askAI, listTi, addTi, clearTi, type TiMsg, type TiMode } from '../lib/api'
import { useAuth } from '../lib/auth'
import type { Doc } from '../lib/types'
import { cx } from '../lib/utils'

const MODES: { k: TiMode; label: string; hint: string }[] = [
  { k: 'gentle', label: 'Nhẹ nhàng', hint: 'Nhận xét thân thiện, khuyến khích bạn viết tiếp.' },
  { k: 'editor', label: 'Biên tập', hint: 'Soi kỹ lỗi diễn đạt, lặp từ, cấu trúc và cách dùng từ.' },
  { k: 'expert', label: 'Chuyên gia', hint: 'Nhận xét sâu về văn phong, nội dung và tính logic.' }
]
const QUICK = [
  { label: 'Nhận xét đoạn đã chọn', q: 'Tí nhận xét chất lượng đoạn văn tôi đã chọn nhé.', needSel: true },
  { label: 'Tìm lỗi lặp từ', q: 'Tìm lỗi lặp từ và câu chưa tự nhiên trong đoạn này, đề xuất bản sửa.', needSel: true },
  { label: 'Đánh giá cảm xúc, liên kết', q: 'Đánh giá cảm xúc và tính liên kết giữa các câu, các ý trong đoạn này.', needSel: true },
  { label: 'Gợi ý tình tiết tiếp theo', q: 'Gợi ý 3 hướng phát triển tình tiết tiếp theo dựa trên nội dung hiện có.', needSel: false }
]

type Msg = TiMsg & { range?: { from: number; to: number } }

/** Tách phần văn bản đề xuất thay thế (trong thẻ <thay_the>) khỏi lời nhận xét */
export function parseTi(c: string): { text: string; sug: string } {
  const m = c.match(/<thay_the>([\s\S]*?)<\/thay_the>/) || c.match(/<thay_the>([\s\S]*)$/)
  if (!m) return { text: c.trim(), sug: '' }
  return { text: c.replace(m[0], '').replace(/<\/?thay_the>/g, '').trim(), sug: m[1].trim() }
}
const toHtml = (t: string) => t.split(/\n{2,}/).map(p => `<p>${p.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\n/g, '<br>')}</p>`).join('')

function Rich({ text }: { text: string }) {
  return <>{text.split(/(\*\*[^*\n]+\*\*)/g).map((p, i) => p.startsWith('**') && p.endsWith('**') ? <b key={i}>{p.slice(2, -2)}</b> : <span key={i}>{p}</span>)}</>
}

/** Tìm vị trí đoạn gốc trong bản thảo: ưu tiên đúng vùng đã chọn lúc hỏi, sau đó tìm theo nội dung */
function locate(ed: Editor, ref: string, range?: { from: number; to: number }): { from: number; to: number } | null {
  if (!ref) return null
  const size = ed.state.doc.content.size
  if (range && range.to <= size && ed.state.doc.textBetween(range.from, range.to, '\n').trim() === ref) return range
  let found: { from: number; to: number } | null = null
  ed.state.doc.descendants((node, pos) => {
    if (found) return false
    if (node.isTextblock) { const i = node.textContent.indexOf(ref); if (i >= 0) found = { from: pos + 1 + i, to: pos + 1 + i + ref.length }; return false }
    return true
  })
  return found
}

/** Tí – linh vật và trợ lý đồng hành sáng tác. Dùng chung cổng AI của website (task "ti"). */
export function TiChat({ editor, doc, lore, onSnapshot }: { editor: Editor; doc: Doc; lore: string; onSnapshot: () => Promise<void> }) {
  const toast = useToast(); const { settings } = useAuth()
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<TiMode>(() => { try { const m = localStorage.getItem('ti-mode'); return m === 'editor' || m === 'expert' ? m : 'gentle' } catch { return 'gentle' } })
  const [msgs, setMsgs] = useState<Msg[]>([]); const [loaded, setLoaded] = useState(false); const [histErr, setHistErr] = useState(false)
  const [input, setInput] = useState(''); const [busy, setBusy] = useState(false)
  const [readAll, setReadAll] = useState(false); const [selLen, setSelLen] = useState(0); const [remaining, setRemaining] = useState<number | null>(null)
  const [done, setDone] = useState<Set<string>>(new Set())
  const [prev, setPrev] = useState<{ m: Msg; sug: string } | null>(null)
  const [copied, setCopied] = useState('')
  const end = useRef<HTMLDivElement>(null)

  const setM = (m: TiMode) => { setMode(m); try { localStorage.setItem('ti-mode', m) } catch { /* bỏ qua */ } }

  // theo dõi đoạn đang được chọn trong trình soạn thảo
  useEffect(() => {
    const f = () => { const { from, to } = editor.state.selection; setSelLen(editor.state.doc.textBetween(from, to, '\n').trim().length) }
    editor.on('selectionUpdate', f); editor.on('update', f); f()
    return () => { editor.off('selectionUpdate', f); editor.off('update', f) }
  }, [editor])

  // đổi tác phẩm → tải lịch sử của tác phẩm đó (khi mở lần đầu)
  useEffect(() => { setMsgs([]); setLoaded(false); setHistErr(false); setDone(new Set()) }, [doc.id])
  useEffect(() => {
    if (!open || loaded) return
    listTi(doc.id).then(l => { setMsgs(l); setLoaded(true) }).catch(() => { setHistErr(true); setLoaded(true) })
  }, [open, loaded, doc.id])
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [msgs, busy, open])

  const send = useCallback(async (q: string, needSel = false) => {
    const text = q.trim(); if (!text || busy) return
    const { from, to } = editor.state.selection
    const sel = editor.state.doc.textBetween(from, to, '\n').trim().slice(0, 6000)
    if (needSel && !sel && !readAll) return toast('Hãy bôi đen đoạn văn cần Tí xem, hoặc bật “Cho Tí đọc cả bản thảo”.', 'err')
    let context = sel ? `ĐOẠN ĐƯỢC CHỌN:\n${sel}\n\n` : ''
    if (readAll) {
      const full = editor.getText(); const budget = Math.max(2000, 11500 - context.length)
      context += `BẢN THẢO "${doc.title}"${full.length > budget ? ' (bản thảo dài, Tí chỉ đọc phần cuối)' : ''}:\n${full.length > budget ? full.slice(-budget) : full}`
    }
    const mine: Msg = { id: crypto.randomUUID(), role: 'user', content: text, ref_text: sel, mode, created_at: new Date().toISOString(), range: sel ? { from, to } : undefined }
    const history = msgs.slice(-8).map(m => ({ role: m.role, content: m.content }))
    setMsgs(l => [...l, mine]); setInput(''); setBusy(true)
    try {
      const r = await askAI({ task: 'ti', prompt: text, context: context || undefined, history, lore: lore || undefined, lang: settings.ai_lang, mode })
      const reply: Msg = { id: crypto.randomUUID(), role: 'assistant', content: r.text, ref_text: sel, mode, created_at: new Date().toISOString(), range: sel ? { from, to } : undefined }
      setMsgs(l => [...l, reply]); setRemaining(r.remaining)
      addTi(doc.id, { role: 'user', content: text, ref_text: sel, mode }).then(() => addTi(doc.id, { role: 'assistant', content: r.text, ref_text: sel, mode })).catch(() => setHistErr(true))
    } catch (e) {
      setMsgs(l => l.filter(m => m.id !== mine.id)); setInput(text); toast((e as Error).message, 'err')
    } finally { setBusy(false) }
  }, [busy, editor, readAll, mode, msgs, lore, doc.id, doc.title, settings.ai_lang, toast])

  const copy = async (id: string, t: string) => {
    try { await navigator.clipboard.writeText(t); setCopied(id); setTimeout(() => setCopied(''), 1500) } catch { toast('Trình duyệt không cho phép sao chép.', 'err') }
  }
  const wipe = async () => {
    if (!confirm('Xóa toàn bộ lịch sử trò chuyện với Tí của tác phẩm này?')) return
    try { await clearTi(doc.id); setMsgs([]) } catch (e) { toast((e as Error).message, 'err') }
  }

  // xác định nơi gợi ý sẽ được áp dụng (hiển thị trong cửa sổ xem trước và dùng lại khi xác nhận)
  const target = (m: Msg) => {
    const hit = locate(editor, m.ref_text, m.range)
    if (hit) return { ...hit, label: 'Thay thế đoạn gốc bên dưới bằng gợi ý của Tí.' }
    const { from, to } = editor.state.selection
    if (m.ref_text && to > from) return { from, to, label: 'Không còn thấy đoạn gốc nguyên vẹn. Gợi ý sẽ thay phần bạn đang bôi đen.' }
    return { from: to, to, label: m.ref_text ? 'Không còn thấy đoạn gốc. Gợi ý sẽ được chèn tại vị trí con trỏ.' : 'Gợi ý sẽ được chèn tại vị trí con trỏ.' }
  }
  const apply = async () => {
    if (!prev) return
    const t = target(prev.m)
    try {
      await onSnapshot() // lưu phiên bản trước khi sửa để có thể khôi phục
      editor.chain().focus().insertContentAt({ from: t.from, to: t.to }, t.from === t.to ? toHtml(prev.sug) : prev.sug.includes('\n') ? toHtml(prev.sug) : prev.sug).run()
      setDone(s => new Set(s).add(prev.m.id)); setPrev(null); toast('Đã áp dụng gợi ý của Tí. Phiên bản trước đã được lưu.')
    } catch (e) { toast((e as Error).message, 'err') }
  }

  const modeInfo = MODES.find(m => m.k === mode)!
  const pt = prev ? target(prev.m) : null

  return (
    <>
      {!open && (
        <button type="button" onClick={() => setOpen(true)} aria-label="Hỏi Tí – trợ lý sáng tác" className="ti-fab no-print">
          <span className="ti-fab-av"><img src="/img/ti-avatar.jpg" alt="" /></span>
          <span className="ti-fab-t">Hỏi Tí</span>
        </button>
      )}

      {open && (
        <section role="dialog" aria-label="Trò chuyện với Tí" className="ti-panel no-print">
          <header className="flex items-center gap-3 border-b px-3 py-2.5" style={{ borderColor: 'var(--line)' }}>
            <img src="/img/ti-avatar.jpg" alt="Tí" className="h-10 w-10 flex-none rounded-full object-cover ring-2 ring-sky-400/60" />
            <div className="min-w-0 flex-1"><b className="block leading-tight">Tí</b><span className="muted block truncate text-[12px]">Trợ lý đồng hành sáng tác</span></div>
            <button className="grid h-8 w-8 place-items-center rounded-lg hover:bg-white/10" onClick={wipe} aria-label="Xóa lịch sử" title="Xóa lịch sử trò chuyện"><Trash2 size={16} /></button>
            <button className="grid h-8 w-8 place-items-center rounded-lg hover:bg-white/10" onClick={() => setOpen(false)} aria-label="Đóng"><X size={18} /></button>
          </header>

          <div className="border-b px-3 py-2" style={{ borderColor: 'var(--line)' }}>
            <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Chế độ của Tí">
              {MODES.map(m => <button key={m.k} role="radio" aria-checked={mode === m.k} onClick={() => setM(m.k)} className={cx('chip !justify-center !px-1 !py-1.5 text-[12.5px]', mode === m.k && 'chip-on')}>{m.label}</button>)}
            </div>
            <p className="muted mt-1.5 text-[12px]">{modeInfo.hint}</p>
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[12px]">
              <span className={selLen ? 'text-emerald-400' : 'muted'}>{selLen ? `Tí đang thấy đoạn bạn chọn (${selLen.toLocaleString('vi-VN')} ký tự)` : 'Chưa chọn đoạn nào trong bài'}</span>
              <label className="flex cursor-pointer items-center gap-1.5"><input type="checkbox" checked={readAll} onChange={e => setReadAll(e.target.checked)} />Cho Tí đọc cả bản thảo</label>
            </div>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto px-3 py-3" aria-live="polite">
            <div className="flex items-start gap-2">
              <img src="/img/ti-avatar.jpg" alt="" className="h-8 w-8 flex-none rounded-full object-cover" />
              <div className="rounded-2xl rounded-tl-sm px-3 py-2 text-[14px]" style={{ background: 'rgba(60,70,150,.45)' }}>
                Chào bạn, Tí đây! 🐣 Mình sẽ cùng bạn đọc, soi và nâng cấp truyện “{doc.title}”. Hãy bôi đen một đoạn rồi hỏi Tí, hoặc chọn một gợi ý nhanh bên dưới nhé.
                <div className="mt-2 flex flex-wrap gap-1.5">{QUICK.map(q => <button key={q.label} className="chip !px-2 !py-1 !text-[12px]" disabled={busy} onClick={() => send(q.q, q.needSel)}>{q.label}</button>)}</div>
              </div>
            </div>

            {histErr && <p className="rounded-lg bg-amber-500/15 px-3 py-2 text-[12.5px] text-amber-200">Chưa lưu hoặc tải được lịch sử trò chuyện. Bạn kiểm tra đã chạy SQL của Tí trên Supabase chưa. Tí vẫn trả lời bình thường.</p>}

            {msgs.map(m => {
              if (m.role === 'user') return (
                <div key={m.id} className="flex justify-end"><div className="max-w-[88%] whitespace-pre-wrap rounded-2xl rounded-tr-sm bg-sky-600 px-3 py-2 text-[14px] text-white">{m.content}{m.ref_text && <div className="mt-1 border-t border-white/25 pt-1 text-[12px] opacity-80">Đoạn chọn: “{m.ref_text.slice(0, 80)}{m.ref_text.length > 80 ? '…' : ''}”</div>}</div></div>
              )
              const { text, sug } = parseTi(m.content); const used = done.has(m.id)
              return (
                <div key={m.id} className="flex items-start gap-2">
                  <img src="/img/ti-avatar.jpg" alt="" className="h-8 w-8 flex-none rounded-full object-cover" />
                  <div className="min-w-0 max-w-[88%]">
                    {text && <div className="whitespace-pre-wrap rounded-2xl rounded-tl-sm px-3 py-2 text-[14px]" style={{ background: 'rgba(60,70,150,.45)' }}><Rich text={text} /></div>}
                    {sug && (
                      <div className="mt-1.5 rounded-xl border p-2.5" style={{ borderColor: 'rgba(124,77,255,.55)', background: 'rgba(124,77,255,.12)' }}>
                        <b className="mb-1 flex items-center gap-1 text-[12px] text-neon-300"><Sparkles size={13} />Gợi ý của Tí</b>
                        <div className="max-h-48 overflow-auto whitespace-pre-wrap text-[13.5px]">{sug}</div>
                        {used ? <p className="mt-2 flex items-center gap-1 text-[12.5px] text-emerald-400"><Check size={14} />Đã áp dụng</p> : done.has('x' + m.id) ? <p className="muted mt-2 text-[12.5px]">Đã bỏ qua gợi ý này.</p> : (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            <button className="btn btn-pri btn-sm" onClick={() => setPrev({ m, sug })}>Áp dụng gợi ý</button>
                            <button className="btn btn-sm" onClick={() => copy(m.id, sug)}>{copied === m.id ? <><Check size={14} />Đã chép</> : <><Copy size={14} />Sao chép</>}</button>
                            <button className="btn btn-sm" onClick={() => setDone(s => new Set(s).add('x' + m.id))}>Bỏ qua</button>
                          </div>)}
                      </div>
                    )}
                    {!sug && <button className="muted mt-1 inline-flex items-center gap-1 text-[12px] hover:text-white" onClick={() => copy(m.id, text)}>{copied === m.id ? <><Check size={12} />Đã chép</> : <><Copy size={12} />Sao chép</>}</button>}
                  </div>
                </div>
              )
            })}

            {busy && <div className="flex items-start gap-2"><img src="/img/ti-avatar.jpg" alt="" className="h-8 w-8 flex-none rounded-full object-cover" /><div className="rounded-2xl rounded-tl-sm px-3 py-2 text-[13.5px]" style={{ background: 'rgba(60,70,150,.45)' }}>Tí đang suy nghĩ<span className="ti-dots"><i>.</i><i>.</i><i>.</i></span></div></div>}
            <div ref={end} />
          </div>

          <form className="border-t p-2.5" style={{ borderColor: 'var(--line)' }} onSubmit={(e: React.FormEvent) => { e.preventDefault(); send(input) }}>
            <div className="flex items-end gap-2">
              <textarea className="inp min-h-[44px] max-h-32 flex-1 resize-none" rows={2} maxLength={1500} value={input} placeholder="Hỏi Tí về đoạn văn, tình tiết, cách diễn đạt…" onChange={e => setInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input) } }} aria-label="Câu hỏi cho Tí" />
              <button className="btn btn-pri !h-11 !w-11 flex-none !p-0" disabled={busy || !input.trim()} aria-label="Gửi"><Send size={18} /></button>
            </div>
            <div className="muted mt-1 flex justify-between text-[11.5px]"><span>Enter để gửi, Shift + Enter xuống dòng</span>{remaining !== null && <span>Còn {remaining} lượt AI hôm nay</span>}</div>
          </form>
        </section>
      )}

      {prev && pt && (
        <Modal title="Xem trước gợi ý của Tí" onClose={() => setPrev(null)} wide>
          <p className="muted mb-3 text-[13px]">{pt.label} Bản thảo chỉ thay đổi khi bạn bấm xác nhận.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><b className="mb-1 block text-[12.5px]">{pt.from < pt.to ? 'Hiện tại' : 'Vị trí chèn'}</b><div className="max-h-64 overflow-auto whitespace-pre-wrap rounded-xl border p-3 text-[13.5px]" style={{ borderColor: 'var(--line)', background: 'rgba(255,80,80,.08)' }}>{pt.from < pt.to ? editor.state.doc.textBetween(pt.from, pt.to, '\n') : '(Con trỏ đang ở đây, chưa có gì bị thay)'}</div></div>
            <div><b className="mb-1 block text-[12.5px]">Gợi ý của Tí</b><div className="max-h-64 overflow-auto whitespace-pre-wrap rounded-xl border p-3 text-[13.5px]" style={{ borderColor: 'var(--line)', background: 'rgba(60,200,120,.1)' }}>{prev.sug}</div></div>
          </div>
          <div className="mt-4 flex justify-end gap-2"><button className="btn" onClick={() => setPrev(null)}>Hủy</button><button className="btn btn-pri" onClick={apply}>{pt.from < pt.to ? 'Thay thế vào bản thảo' : 'Chèn vào bản thảo'}</button></div>
        </Modal>
      )}
    </>
  )
}
