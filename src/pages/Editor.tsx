import type React from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useEditor, EditorContent, type Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Underline from '@tiptap/extension-underline'
import TextAlign from '@tiptap/extension-text-align'
import Link from '@tiptap/extension-link'
import Image from '@tiptap/extension-image'
import Placeholder from '@tiptap/extension-placeholder'
import CharacterCount from '@tiptap/extension-character-count'
import { BookOpen, Bold, Italic, Underline as U, Strikethrough, AlignLeft, AlignCenter, AlignRight, List, ListOrdered, Link2, ImageIcon, Code, Undo2, Redo2, Maximize2, Home, FileText, X, Plus, Pencil, Download, Copy, Save, Target, Moon, Lightbulb, BarChart3, Zap, Send, History, Quote, Sparkles, PenLine } from 'lucide-react'
import { Banner, Empty, Modal, Spinner, useToast } from '../components/ui'
import { DocModal, CoverImg } from '../components/forms'
import { exportPdf } from '../lib/pdf'
import { StoryBook } from '../components/StoryBook'
import { TiChat } from '../components/TiChat'
import { getDoc, listDocs, listProjects, saveContent, snapshot, listVersions, recordSession, updateDoc, uploadInlineImage, askAI, log, listNotes, loreText } from '../lib/api'
import { useAuth } from '../lib/auth'
import type { Doc, Project, StoryNote } from '../lib/types'
import { countWords, download, fmtDur, htmlToText, rel, safeName, cx } from '../lib/utils'

const AI_ACTS = [
  { task: 'idea', label: 'Phát triển ý tưởng', icon: Lightbulb, needSel: false }, { task: 'write', label: 'Viết mở bài / kết bài', icon: PenLine, needSel: false },
  { task: 'improve', label: 'Chỉnh sửa & cải thiện', icon: Sparkles, needSel: true }, { task: 'fix', label: 'Kiểm tra chính tả', icon: Pencil, needSel: true },
  { task: 'analyze', label: 'Phân tích nội dung', icon: BarChart3, needSel: false }, { task: 'continue', label: 'Viết tiếp đoạn văn', icon: Send, needSel: false }
] as const

export default function EditorPage() {
  const { id } = useParams(); const nav = useNavigate(); const toast = useToast(); const { settings, profile } = useAuth()
  const [doc, setDoc] = useState<Doc | null>(null); const [docs, setDocs] = useState<Doc[] | null>(null); const [projects, setProjects] = useState<Project[]>([])
  const [state, setState] = useState<'saved' | 'saving' | 'dirty' | 'error'>('saved'); const [savedAt, setSavedAt] = useState<Date | null>(null)
  const [focus, setFocus] = useState(settings.focus_default); const [info, setInfo] = useState(false); const [versions, setVersions] = useState<null | Awaited<ReturnType<typeof listVersions>>>(null)
  const [exp, setExp] = useState(false); const [title, setTitle] = useState('')
  const [notes, setNotes] = useState<StoryNote[]>([]); const [book, setBook] = useState(false); const [useLore, setUseLore] = useState(true)
  const pid = doc?.project_id || null
  useEffect(() => { if (pid) listNotes(pid).then(setNotes).catch(() => setNotes([])); else setNotes([]) }, [pid, book])
  const [, tick] = useState(0)
  const dirty = useRef(false); const base = useRef(0); const lastWc = useRef(0); const secs = useRef(0); const docRef = useRef<Doc | null>(null)

  // chọn tác phẩm: theo URL, nếu không thì mở tác phẩm sửa gần nhất
  useEffect(() => {
    listProjects().then(setProjects).catch(() => {})
    if (id) getDoc(id).then(d => { setDoc(d); setTitle(d?.title || ''); docRef.current = d; base.current = lastWc.current = d?.word_count || 0 }).catch(e => toast(e.message, 'err'))
    else listDocs().then(l => { setDocs(l); if (l[0]) nav(`/soan-thao/${l[0].id}`, { replace: true }) }).catch(e => toast(e.message, 'err'))
  }, [id]) // eslint-disable-line

  const editor = useEditor({
    extensions: [StarterKit, Underline, Link.configure({ openOnClick: false }), Image, TextAlign.configure({ types: ['heading', 'paragraph'] }), Placeholder.configure({ placeholder: 'Bắt đầu viết câu chuyện của bạn tại đây...' }), CharacterCount],
    editorProps: { attributes: { class: 'prose-ed', 'aria-label': 'Nội dung tác phẩm', spellcheck: 'true' } },
    onUpdate: () => { dirty.current = true; setState('dirty') }
  })
  useEffect(() => { if (editor && doc && editor.getHTML() !== doc.content) editor.commands.setContent(doc.content || '', false) }, [editor, doc?.id]) // eslint-disable-line

  const save = useCallback(async (manual = false) => {
    const d = docRef.current; if (!editor || !d) return
    if (!dirty.current && !manual) return
    setState('saving')
    try {
      const wc = await saveContent(d.id, editor.getHTML()); dirty.current = false; lastWc.current = wc
      setState('saved'); setSavedAt(new Date()); setDoc(x => x ? { ...x, word_count: wc } : x)
      if (manual) toast('Đã lưu.')
    } catch (e) { setState('error'); toast('Không lưu được: ' + (e as Error).message, 'err') }
  }, [editor, toast])

  // tự động lưu 3 giây sau khi ngừng gõ + đếm thời gian viết thật
  useEffect(() => {
    if (!settings.autosave) return
    const t = setInterval(() => { if (dirty.current) save() }, 3000); return () => clearInterval(t)
  }, [save, settings.autosave])
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === 'visible' && (dirty.current || state === 'dirty')) secs.current += 1; tick(n => n + 1) }, 1000); return () => clearInterval(t)
  }, [state])
  // ghi phiên viết mỗi 60 giây và khi rời trang
  const flush = useCallback(async () => {
    const d = docRef.current; if (!d || !editor) return
    const wc = countWords(editor.getText()); const added = wc - base.current; const s = secs.current
    if (added > 0 || s >= 10) { try { await recordSession(d.id, added, s); base.current = wc; secs.current = 0 } catch { /* thử lại lần sau */ } }
  }, [editor])
  useEffect(() => { const t = setInterval(flush, 60000); return () => { clearInterval(t); save(); flush() } }, [flush, save, id]) // eslint-disable-line
  useEffect(() => { const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(true) } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [save])
  useEffect(() => { const b = (e: BeforeUnloadEvent) => { if (dirty.current) { e.preventDefault(); e.returnValue = '' } }; addEventListener('beforeunload', b); return () => removeEventListener('beforeunload', b) }, [])
  useEffect(() => { document.body.classList.toggle('focus-mode', focus); return () => document.body.classList.remove('focus-mode') }, [focus])

  const words = editor ? countWords(editor.getText()) : 0; const chars = editor ? editor.storage.characterCount.characters() : 0
  const outline = useMemo(() => { void words; return editor ? (() => { const o: { text: string; level: number; pos: number }[] = []; editor.state.doc.descendants((n, pos) => { if (n.type.name === 'heading') o.push({ text: n.textContent, level: n.attrs.level, pos }) }); return o })() : [] }, [editor, words, state])
  const goal = doc?.goal_words || 0; const pc = goal ? Math.min(100, Math.round(words / goal * 100)) : 0

  async function rename() { if (doc && title.trim() && title !== doc.title) { const d = await updateDoc(doc.id, { title: title.trim() }); setDoc(d); docRef.current = d } }
  const insertImage = () => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.onchange = async () => { const f = i.files?.[0]; if (!f) return; if (f.size > 5e6) return toast('Ảnh tối đa 5MB.', 'err'); try { const u = await uploadInlineImage(f); editor?.chain().focus().setImage({ src: u }).run() } catch (e) { toast((e as Error).message, 'err') } }; i.click() }
  const setLink = () => { const u = prompt('Địa chỉ liên kết (https://...)'); if (u === null) return; if (!/^https?:\/\//i.test(u) && u) return toast('Liên kết phải bắt đầu bằng http:// hoặc https://', 'err'); u ? editor?.chain().focus().setLink({ href: u }).run() : editor?.chain().focus().unsetLink().run() }

  if (!id && docs && !docs.length) return <div className="pt-24"><div className="card"><Empty icon={<PenLine size={48} />} title="Chưa có tác phẩm nào" text="Tạo tác phẩm đầu tiên để bắt đầu viết. Mọi thay đổi được tự động lưu."><button className="btn btn-pri" onClick={() => setInfo(true)}><Plus size={18} />Tạo tác phẩm mới</button></Empty></div>{info && <DocModal projects={projects} onClose={() => setInfo(false)} onSaved={d => nav(`/soan-thao/${d.id}`)} />}</div>
  if (!doc || !editor) return <Spinner />

  const exportAs = (k: 'txt' | 'md' | 'html' | 'pdf') => {
    const name = safeName(doc.title); const html = editor.getHTML(); setExp(false)
    if (k === 'txt') download(`${name}.txt`, `${doc.title}\n\n${htmlToText(html)}`, 'text/plain;charset=utf-8')
    if (k === 'html') download(`${name}.html`, `<!doctype html><meta charset="utf-8"><title>${doc.title.replace(/</g, '&lt;')}</title><body style="max-width:760px;margin:40px auto;font:18px/1.7 serif">${html}`, 'text/html')
    if (k === 'md') download(`${name}.md`, `# ${doc.title}\n\n` + html.replace(/<h1>(.*?)<\/h1>/g, '# $1\n\n').replace(/<h2>(.*?)<\/h2>/g, '## $1\n\n').replace(/<h3>(.*?)<\/h3>/g, '### $1\n\n').replace(/<strong>(.*?)<\/strong>/g, '**$1**').replace(/<em>(.*?)<\/em>/g, '*$1*').replace(/<li>(.*?)<\/li>/g, '- $1\n').replace(/<\/p>/g, '\n\n').replace(/<[^>]+>/g, ''), 'text/markdown')
    if (k === 'pdf') exportPdf(doc, html, profile?.display_name || '').catch(e => toast((e as Error).message, 'err'))
    log('export', `Xuất “${doc.title}” (${k.toUpperCase()})`).catch(() => {})
  }
  const copy = async () => { try { await navigator.clipboard.writeText(editor.getText()); toast('Đã sao chép nội dung.') } catch { toast('Trình duyệt không cho phép sao chép.', 'err') } }
  const stText = { saved: savedAt ? `Đã lưu tự động: ${savedAt.toLocaleTimeString('vi-VN')}` : 'Đã lưu', saving: 'Đang lưu…', dirty: 'Có thay đổi chưa lưu', error: 'Lỗi lưu – nhấn Ctrl+S để thử lại' }[state]

  return (
    <div className="relative pb-24">
      <Banner img="b-ed2" title="" sub="" />
      <style>{`.top-banner{height:112px !important}.top-banner h1,.top-banner p{display:none}`}</style>
      <div className="no-print -mt-12 relative z-10 flex items-end gap-2">
        <button className="flex h-10 items-center gap-2 rounded-t-xl border border-b-0 px-4 text-[13px]" style={{ borderColor: 'var(--line)', background: 'var(--panel)' }} onClick={() => nav('/')}><Home size={16} />Trang chủ</button>
        <div className="flex h-10 items-center gap-2 rounded-t-xl border border-b-0 px-4 text-[13px] text-white" style={{ borderColor: 'var(--line)', background: 'linear-gradient(180deg,rgba(124,77,255,.4),var(--panel))' }}><FileText size={16} /><span className="max-w-[180px] truncate">{doc.title}</span><button onClick={() => nav('/thu-vien')} aria-label="Đóng tác phẩm"><X size={15} /></button></div>
        <button className="grid h-10 w-10 place-items-center rounded-t-xl border border-b-0" style={{ borderColor: 'var(--line)', background: 'var(--panel)' }} onClick={() => setInfo(true)} aria-label="Tạo hoặc sửa tác phẩm"><Plus size={18} /></button>
      </div>
      <div className="no-print flex flex-wrap items-center gap-3 py-3">
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-neon-500/20 text-neon-300"><FileText size={22} /></span>
        <div className="min-w-0"><div className="flex items-center gap-2"><input value={title} onChange={e => setTitle(e.target.value)} onBlur={rename} onKeyDown={e => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} maxLength={120} aria-label="Tiêu đề" className="min-w-[160px] bg-transparent text-xl font-bold outline-none" style={{ width: `${Math.max(12, title.length + 2)}ch`, maxWidth: '60vw' }} /><button onClick={() => setInfo(true)} aria-label="Sửa thông tin tác phẩm" className="muted"><Pencil size={15} /></button></div><span className={cx('text-[12px]', state === 'error' ? 'text-rose-300' : 'muted')} aria-live="polite">{stText}</span></div>
        <span className="flex-1" />
        <div className="relative"><button className="btn" onClick={() => setExp(e => !e)} aria-haspopup="menu" aria-expanded={exp}><Download size={17} />Xuất file</button>{exp && <div role="menu" className="absolute right-0 top-12 z-20 w-44 rounded-xl border p-1 shadow-glow" style={{ background: 'var(--solid)', borderColor: 'var(--line)' }}>{([['txt', 'Văn bản (.txt)'], ['md', 'Markdown (.md)'], ['html', 'Trang web (.html)'], ['pdf', 'PDF (có ảnh bìa)']] as const).map(([k, v]) => <button role="menuitem" key={k} className="block w-full rounded-lg px-3 py-2 text-left hover:bg-white/10" onClick={() => exportAs(k)}>{v}</button>)}</div>}</div>
        <button className="btn" onClick={copy}><Copy size={17} />Sao chép</button>
        <button className="btn" onClick={async () => { setVersions(await listVersions(doc.id)) }}><History size={17} />Phiên bản</button>
        <button className="btn btn-pri" onClick={() => save(true)}><Save size={17} />Lưu</button>
      </div>

      <div className="grid gap-3 xl:grid-cols-[196px_minmax(0,1fr)_290px]" style={{ minHeight: 'calc(100vh - 230px)' }}>
        <aside className="ed-extra no-print space-y-3 max-xl:grid max-xl:grid-cols-3 max-xl:gap-3 max-xl:space-y-0">
          <section className="card !p-3"><h3 className="mb-2 flex items-center gap-2 text-[13px] font-bold"><BookOpen size={16} className="text-sky-300" />Sổ truyện</h3>
            {pid ? <>
              {notes.length ? <div className="mb-2 flex flex-wrap gap-1.5">{notes.map(n => <button key={n.id} className="chip !px-2 !py-1 !text-[12px]" title={n.kind === 'character' ? 'Chèn tên nhân vật' : 'Chèn tên địa điểm'} onClick={() => editor.chain().focus().insertContent(n.name).run()}>{n.kind === 'character' ? '👤' : '📍'} {n.name}</button>)}</div> : <p className="muted mb-2 text-[12.5px]">Chưa có nhân vật hay địa điểm nào.</p>}
              <button className="btn btn-sm w-full" onClick={() => setBook(true)}><BookOpen size={14} />Mở sổ truyện</button>
              <label className="mt-2 flex items-center gap-2 text-[12.5px]"><input type="checkbox" checked={useLore} onChange={e => setUseLore(e.target.checked)} />AI đọc sổ truyện khi viết</label>
            </> : <p className="muted text-[12.5px]">Gắn tác phẩm vào một dự án (nút sửa thông tin) để dùng sổ truyện.</p>}</section>
          <section className="card !p-3"><h3 className="mb-2 flex items-center gap-2 text-[13px] font-bold"><Lightbulb size={16} className="text-amber-300" />Dàn ý bài viết</h3>
            {outline.length ? outline.map((o, i) => <button key={i} className="block w-full truncate rounded-lg px-2 py-1.5 text-left text-[13px] hover:bg-white/10" style={{ paddingLeft: 8 + (o.level - 1) * 12 }} onClick={() => { editor.chain().focus().setTextSelection(o.pos + 1).scrollIntoView().run() }}>{o.text || '(trống)'}</button>) : <p className="muted text-[12.5px]">Dùng Tiêu đề 1–3 để tạo dàn ý. Dàn ý hiện ở đây.</p>}</section>
          <section className="card !p-3 text-[13px]"><h3 className="mb-2 flex items-center gap-2 font-bold"><BarChart3 size={16} className="text-sky-300" />Thống kê nhanh</h3>
            <p className="flex justify-between py-1"><span className="muted">Số từ</span><b className="text-neon-300">{words.toLocaleString('vi-VN')}</b></p><p className="flex justify-between py-1"><span className="muted">Ký tự</span><b>{chars.toLocaleString('vi-VN')}</b></p><p className="flex justify-between py-1"><span className="muted">Thời gian viết</span><b className="text-emerald-400">{fmtDur(secs.current)}</b></p>
            <div className="mt-2 flex items-center gap-2"><button className="grid h-12 w-12 flex-none place-items-center rounded-full text-[11px] font-bold" style={{ background: `conic-gradient(var(--accent) ${pc * 3.6}deg,rgba(255,255,255,.12) 0)` }} onClick={async () => { const v = prompt('Mục tiêu số từ cho tác phẩm này (0 = tắt):', String(goal)); if (v === null) return; const d = await updateDoc(doc.id, { goal_words: Math.max(0, +v || 0) }); setDoc(d) }} aria-label="Đặt mục tiêu"><span className="grid h-9 w-9 place-items-center rounded-full" style={{ background: 'var(--solid)' }}>{goal ? pc + '%' : '—'}</span></button><div className="muted text-[12px]">Mục tiêu<br /><b className="text-[var(--text)]">{goal ? `${words}/${goal} từ` : 'Đặt mục tiêu'}</b></div></div></section>
          <section className="card !p-3 text-[13px]"><h3 className="mb-1 flex items-center gap-2 font-bold"><Zap size={16} className="text-yellow-300" />Chế độ viết</h3>
            <button className={cx('flex w-full items-center gap-2 rounded-lg px-2 py-2 hover:bg-white/10', focus && 'bg-neon-500/30')} onClick={() => setFocus(f => !f)}><Target size={15} />Tập trung</button>
            <button className="flex w-full items-center gap-2 rounded-lg px-2 py-2 hover:bg-white/10" onClick={() => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => toast('Trình duyệt không cho phép toàn màn hình.', 'err'))}><Maximize2 size={15} />Toàn màn hình</button>
            <button className="flex w-full items-center gap-2 rounded-lg px-2 py-2 hover:bg-white/10" onClick={() => { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t }}><Moon size={15} />Chế độ ban đêm</button></section>
        </aside>

        <section className="flex min-w-0 flex-col">
          <Toolbar editor={editor} onImage={insertImage} onLink={setLink} onFocus={() => setFocus(f => !f)} />
          <div className="paper relative flex-1 overflow-auto rounded-b-2xl border p-6" style={{ borderColor: 'var(--line)', fontFamily: settings.editor_font }}>
            <div className="relative mb-5 aspect-[3.3/1] overflow-hidden rounded-xl"><CoverImg k={doc.cover_key} className="absolute inset-0 h-full w-full object-cover" /><button className="btn btn-sm no-print absolute right-3 top-3 z-10" onClick={() => setInfo(true)}><ImageIcon size={14} />Đổi ảnh bìa</button><div className="absolute inset-0 bg-gradient-to-r from-ink-950/70 to-transparent" /><div className="absolute bottom-[14%] left-[6%] right-[6%] font-script text-[clamp(26px,4vw,46px)] leading-none text-white" style={{ textShadow: '0 3px 18px rgba(0,0,0,.7)' }}>{doc.title}</div></div>
            <EditorContent editor={editor} />
          </div>
          <div className="no-print muted flex flex-wrap items-center gap-4 px-2 pt-2 text-[12.5px]"><span>Rich text</span>{settings.word_count && <><span>{words.toLocaleString('vi-VN')} từ</span><span>{Math.max(1, Math.round(words / 200))} phút đọc</span></>}<span className="ml-auto text-emerald-400">Phím tắt: Ctrl + S để lưu ✓</span></div>
        </section>

        <AIPanel editor={editor} doc={doc} lore={useLore && notes.length ? loreText(notes) : ''} onSnapshot={async () => { await save(true); await snapshot({ id: doc.id, content: editor.getHTML(), word_count: words }, 'Trước khi AI chỉnh sửa') }} />
      </div>

      {book && pid && <StoryBook project={{ id: pid, title: projects.find(p => p.id === pid)?.title || 'Dự án' }} onClose={() => setBook(false)} onInsert={n => { editor.chain().focus().insertContent(n).run() }} />}
      <TiChat editor={editor} doc={doc} lore={useLore && notes.length ? loreText(notes) : ''} onSnapshot={async () => { await save(true); await snapshot({ id: doc.id, content: editor.getHTML(), word_count: words }, 'Trước khi Tí chỉnh sửa') }} />
      {info && <DocModal doc={doc} projects={projects} onClose={() => setInfo(false)} onSaved={d => { setDoc(d); docRef.current = d; setTitle(d.title) }} />}
      {versions && (
        <Modal title="Phiên bản đã lưu" onClose={() => setVersions(null)} wide>
          <button className="btn btn-sm mb-3" onClick={async () => { await save(true); await snapshot({ id: doc.id, content: editor.getHTML(), word_count: words }, 'Lưu thủ công'); setVersions(await listVersions(doc.id)); toast('Đã tạo phiên bản.') }}><Save size={15} />Lưu phiên bản hiện tại</button>
          {versions.length ? versions.map(v => <div key={v.id} className="flex items-center gap-3 border-t py-2.5" style={{ borderColor: 'var(--line)' }}><div className="flex-1"><b>{v.label || 'Phiên bản'}</b><p className="muted text-[12.5px]">{rel(v.created_at)} · {v.word_count} từ</p></div><button className="btn btn-sm" onClick={async () => { if (!confirm('Khôi phục phiên bản này? Nội dung hiện tại sẽ được lưu thành một phiên bản trước.')) return; await snapshot({ id: doc.id, content: editor.getHTML(), word_count: words }, 'Trước khi khôi phục'); editor.commands.setContent(v.content, true); setVersions(null); toast('Đã khôi phục.') }}>Khôi phục</button></div>) : <p className="muted">Chưa có phiên bản nào.</p>}
        </Modal>
      )}
    </div>
  )
}

function Toolbar({ editor, onImage, onLink, onFocus }: { editor: Editor; onImage: () => void; onLink: () => void; onFocus: () => void }) {
  const [, force] = useState(0); useEffect(() => { const f = () => force(n => n + 1); editor.on('transaction', f); return () => { editor.off('transaction', f) } }, [editor])
  const B = ({ on, active, label, children }: { on: () => void; active?: boolean; label: string; children: React.ReactNode }) => <button type="button" onClick={on} aria-label={label} title={label} aria-pressed={active} className={cx('grid h-9 w-9 place-items-center rounded-lg hover:bg-white/10', active && 'bg-neon-500/40')}>{children}</button>
  const c = () => editor.chain().focus(); const val = editor.isActive('heading', { level: 1 }) ? 'h1' : editor.isActive('heading', { level: 2 }) ? 'h2' : editor.isActive('heading', { level: 3 }) ? 'h3' : 'p'
  return (
    <div role="toolbar" aria-label="Định dạng" className="no-print flex flex-wrap items-center gap-0.5 rounded-t-2xl border border-b-0 px-2 py-1.5" style={{ borderColor: 'var(--line)', background: 'var(--panel)' }}>
      <select aria-label="Kiểu đoạn" className="inp !min-h-[36px] !w-auto !px-2 text-[13px]" value={val} onChange={e => { const v = e.target.value; v === 'p' ? c().setParagraph().run() : c().toggleHeading({ level: +v[1] as 1 | 2 | 3 }).run() }}><option value="p">Đoạn văn</option><option value="h1">Tiêu đề 1</option><option value="h2">Tiêu đề 2</option><option value="h3">Tiêu đề 3</option></select>
      <i className="mx-1 h-5 w-px bg-white/20" />
      <B label="In đậm" active={editor.isActive('bold')} on={() => c().toggleBold().run()}><Bold size={17} /></B><B label="In nghiêng" active={editor.isActive('italic')} on={() => c().toggleItalic().run()}><Italic size={17} /></B><B label="Gạch chân" active={editor.isActive('underline')} on={() => c().toggleUnderline().run()}><U size={17} /></B><B label="Gạch ngang" active={editor.isActive('strike')} on={() => c().toggleStrike().run()}><Strikethrough size={17} /></B>
      <i className="mx-1 h-5 w-px bg-white/20" />
      <B label="Căn trái" active={editor.isActive({ textAlign: 'left' })} on={() => c().setTextAlign('left').run()}><AlignLeft size={17} /></B><B label="Căn giữa" active={editor.isActive({ textAlign: 'center' })} on={() => c().setTextAlign('center').run()}><AlignCenter size={17} /></B><B label="Căn phải" active={editor.isActive({ textAlign: 'right' })} on={() => c().setTextAlign('right').run()}><AlignRight size={17} /></B>
      <B label="Danh sách" active={editor.isActive('bulletList')} on={() => c().toggleBulletList().run()}><List size={17} /></B><B label="Danh sách số" active={editor.isActive('orderedList')} on={() => c().toggleOrderedList().run()}><ListOrdered size={17} /></B>
      <i className="mx-1 h-5 w-px bg-white/20" />
      <B label="Liên kết" active={editor.isActive('link')} on={onLink}><Link2 size={17} /></B><B label="Chèn ảnh" on={onImage}><ImageIcon size={17} /></B><B label="Trích dẫn" active={editor.isActive('blockquote')} on={() => c().toggleBlockquote().run()}><Quote size={17} /></B><B label="Khối mã" active={editor.isActive('codeBlock')} on={() => c().toggleCodeBlock().run()}><Code size={17} /></B>
      <i className="mx-1 h-5 w-px bg-white/20" />
      <B label="Hoàn tác" on={() => c().undo().run()}><Undo2 size={17} /></B><B label="Làm lại" on={() => c().redo().run()}><Redo2 size={17} /></B>
      <span className="flex-1" /><B label="Chế độ tập trung" on={onFocus}><Maximize2 size={17} /></B>
    </div>
  )
}

function AIPanel({ editor, doc, lore, onSnapshot }: { editor: Editor; doc: Doc; lore: string; onSnapshot: () => Promise<void> }) {
  const { settings, profile } = useAuth(); const toast = useToast()
  const [busy, setBusy] = useState(false); const [res, setRes] = useState<{ text: string; hadSel: boolean; from: number; to: number } | null>(null); const [prompt, setPrompt] = useState('')
  async function run(task: string, needSel = false, extra = '') {
    const { from, to } = editor.state.selection; const sel = editor.state.doc.textBetween(from, to, '\n'); const hadSel = !!sel.trim()
    if (needSel && !hadSel) return toast('Hãy bôi đen đoạn văn cần xử lý trước.', 'err')
    const full = editor.getText(); const ctx = hadSel ? sel : full.slice(-6000)
    setBusy(true); setRes(null)
    try { const r = await askAI({ task, prompt: extra || prompt, context: ctx, style: settings.ai_style, lang: settings.ai_lang, lore: lore || undefined }); setRes({ text: r.text, hadSel, from, to }); setPrompt('') } catch (e) { toast((e as Error).message, 'err') } finally { setBusy(false) }
  }
  const toHtml = (t: string) => t.split(/\n{2,}/).map(p => `<p>${p.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\n/g, '<br>')}</p>`).join('')
  return (
    <aside className="ed-extra no-print">
      <div className="card flex h-full flex-col gap-2.5">
        <h3 className="font-bold">Trợ Lý AI ✨</h3>
        <div className="flex flex-col items-center gap-2"><img src="/img/robot.jpg" alt="" className="h-20 rounded-full" style={{ mixBlendMode: 'screen' }} /><div className="w-full rounded-xl border px-3 py-2 text-[13px]" style={{ borderColor: 'var(--line)', background: 'rgba(60,70,150,.35)' }}>Bạn muốn mình hỗ trợ gì hôm nay? 🚀</div></div>
        {AI_ACTS.map(a => <button key={a.task} disabled={busy} className="btn !justify-start" onClick={() => run(a.task, a.needSel)}><a.icon size={17} className="text-amber-300" />{a.label}</button>)}
        {busy && <p className="muted text-[13px]" aria-live="polite">AI đang viết…</p>}
        {res && <div className="rounded-xl border p-3 text-[13px]" style={{ borderColor: 'var(--line)', background: 'rgba(0,0,0,.2)' }}>
          <p className="max-h-52 overflow-auto whitespace-pre-wrap">{res.text}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button className="btn btn-sm btn-pri" onClick={async () => { await onSnapshot(); editor.chain().focus().insertContentAt(res.hadSel ? res.to : editor.state.selection.to, toHtml(res.text)).run(); setRes(null) }}>Chèn vào bài</button>
            {res.hadSel && <button className="btn btn-sm" onClick={async () => { await onSnapshot(); editor.chain().focus().insertContentAt({ from: res.from, to: res.to }, toHtml(res.text)).run(); setRes(null) }}>Thay đoạn đã chọn</button>}
            <button className="btn btn-sm" onClick={() => navigator.clipboard.writeText(res.text).then(() => toast('Đã sao chép.'))}>Sao chép</button></div>
          <p className="muted mt-1 text-[11.5px]">AI không tự sửa bài của bạn. Bản gốc được lưu thành phiên bản trước khi chèn hoặc thay.</p></div>}
        <form className="mt-auto flex gap-2" onSubmit={e => { e.preventDefault(); if (prompt.trim()) run('write', false) }}>
          <textarea className="inp min-h-[56px] flex-1 !text-[13px]" rows={2} placeholder="Nhập yêu cầu của bạn..." maxLength={1500} value={prompt} onChange={e => setPrompt(e.target.value)} aria-label="Yêu cầu cho AI" />
          <button className="btn btn-pri !px-3" disabled={busy || !prompt.trim()} aria-label="Gửi"><Send size={18} /></button></form>
        <p className="muted text-[11px]">Tác phẩm “{doc.title}” chỉ được gửi cho AI khi bạn bấm một nút ở trên.</p>
      </div>
    </aside>
  )
}
