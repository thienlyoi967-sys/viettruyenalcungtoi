import type React from 'react'
import { useEffect, useRef, useState } from 'react'
import { FileText, Clock, MoreHorizontal, Crown, Upload, X } from 'lucide-react'
import { Modal, useToast } from './ui'
import { COVERS, TYPE_LABEL, STATUS_LABEL, PROJ_LABEL, type Doc, type Project, type DocType, type DocStatus, type ProjStatus } from '../lib/types'
import { createDoc, updateDoc, createProject, updateProject, coverUrl, isCustomCover, uploadCover, listMyCovers, deleteCover } from '../lib/api'
import { fmtN, rel, cx } from '../lib/utils'

export const statusColor = (s: string) => ({ done: 'bg-emerald-500', writing: 'bg-blue-500', draft: 'bg-neon-500', archived: 'bg-slate-500' } as Record<string, string>)[s] || 'bg-neon-500'

export function CoverImg({ k, className, alt = '' }: { k: string; className?: string; alt?: string }) {
  const [src, setSrc] = useState<string | undefined>(isCustomCover(k) ? undefined : `/img/${k}.jpg`)
  useEffect(() => {
    let on = true
    if (!isCustomCover(k)) { setSrc(`/img/${k}.jpg`); return }
    coverUrl(k).then(u => on && setSrc(u)).catch(() => on && setSrc('/img/c1.jpg'))
    return () => { on = false }
  }, [k])
  return <img src={src} alt={alt} className={className} />
}

export function CoverPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const toast = useToast(); const file = useRef<HTMLInputElement>(null)
  const [mine, setMine] = useState<string[]>([]); const [busy, setBusy] = useState(false)
  const load = () => listMyCovers().then(setMine).catch(() => {})
  useEffect(() => { load() }, [])
  const pick = async (f?: File) => {
    if (!f) return; setBusy(true)
    try { const k = await uploadCover(f); onChange(k); await load(); toast('Đã tải ảnh bìa lên.') }
    catch (e) { toast((e as Error).message, 'err') }
    finally { setBusy(false); if (file.current) file.current.value = '' }
  }
  const del = async (k: string) => {
    if (!confirm('Xóa ảnh này khỏi thư viện ảnh của bạn?')) return
    try { await deleteCover(k); setMine(m => m.filter(x => x !== k)); if (value === k) onChange('c1') } catch (e) { toast((e as Error).message, 'err') }
  }
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <button type="button" className="btn btn-sm" disabled={busy} onClick={() => file.current?.click()}><Upload size={15} />{busy ? 'Đang tải…' : 'Tải ảnh từ máy'}</button>
        <input ref={file} type="file" accept="image/*" hidden onChange={e => pick(e.target.files?.[0])} />
        <span className="muted text-[12px]">JPG, PNG… tối đa 10MB. Nên dùng ảnh ngang hoặc ảnh bìa sách.</span>
      </div>
      {mine.length > 0 && <>
        <span className="muted mb-1 block text-[12px]">Ảnh của tôi</span>
        <div className="mb-3 grid grid-cols-4 gap-2" role="radiogroup" aria-label="Ảnh bìa của tôi">
          {mine.map(k => (
            <div key={k} className="relative">
              <button type="button" role="radio" aria-checked={value === k} onClick={() => onChange(k)} className={cx('block aspect-[2.6/1] w-full overflow-hidden rounded-lg border-2', value === k ? 'border-sky-400' : 'border-transparent')}>
                <CoverImg k={k} className="h-full w-full object-cover" />
              </button>
              <button type="button" aria-label="Xóa ảnh" onClick={() => del(k)} className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-black/70 text-white hover:bg-red-600"><X size={12} /></button>
            </div>
          ))}
        </div>
      </>}
      <span className="muted mb-1 block text-[12px]">Ảnh có sẵn</span>
      <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Ảnh bìa có sẵn">
        {COVERS.map(c => (
          <button type="button" key={c} role="radio" aria-checked={value === c} onClick={() => onChange(c)} className={cx('aspect-[2.6/1] overflow-hidden rounded-lg border-2', value === c ? 'border-sky-400' : 'border-transparent')}>
            <img src={`/img/${c}.jpg`} alt="" className="h-full w-full object-cover" />
          </button>
        ))}
      </div>
    </div>
  )
}

export function DocCard({ d, onOpen, onMore }: { d: Doc; onOpen: () => void; onMore?: (e: React.MouseEvent) => void }) {
  return (
    <div role="button" tabIndex={0} onClick={onOpen} onKeyDown={e => e.key === 'Enter' && onOpen()} className="group relative flex min-h-[200px] cursor-pointer flex-col justify-end overflow-hidden rounded-2xl border transition hover:-translate-y-0.5 hover:shadow-glow" style={{ borderColor: 'var(--line)' }}>
      <CoverImg k={d.cover_key} className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg,rgba(6,9,36,0) 25%,rgba(6,9,36,.92) 80%)' }} />
      {d.pinned && <span className="absolute left-0 top-0 grid h-8 w-8 place-items-center bg-neon-500" style={{ clipPath: 'polygon(0 0,100% 0,0 100%)' }}><Crown size={12} className="-ml-1 -mt-1" /></span>}
      <span className={cx('badge absolute right-2.5 top-2.5', statusColor(d.status))}>{STATUS_LABEL[d.status]}</span>
      <div className="relative z-10 p-3 text-white">
        <b className="block truncate text-[15px]">{d.title}</b>
        <p className="line-clamp-2 text-[12.5px] text-[#d3d8ff]">{d.description || TYPE_LABEL[d.type]}</p>
        <div className="mt-2 flex items-center gap-3 text-[12px] text-[#c3c9f5]">
          <span className="inline-flex items-center gap-1"><FileText size={13} />{fmtN(d.word_count)} từ</span><span className="inline-flex items-center gap-1"><Clock size={13} />{rel(d.updated_at)}</span>
          {onMore && <button className="ml-auto grid h-8 w-8 place-items-center rounded-lg hover:bg-white/15" onClick={e => { e.stopPropagation(); onMore(e) }} aria-label="Tùy chọn"><MoreHorizontal size={18} /></button>}
        </div>
      </div>
    </div>
  )
}

export function DocModal({ doc, projects, onClose, onSaved }: { doc?: Doc; projects: Project[]; onClose: () => void; onSaved: (d: Doc) => void }) {
  const toast = useToast()
  const [f, set] = useState({ title: doc?.title || '', type: (doc?.type || 'short') as DocType, status: (doc?.status || 'draft') as DocStatus, project_id: doc?.project_id || '', tags: (doc?.tags || []).join(', '), description: doc?.description || '', cover_key: doc?.cover_key || 'c1', goal_words: doc?.goal_words || 0 })
  const [busy, setBusy] = useState(false)
  const save = async () => {
    if (!f.title.trim()) return toast('Hãy nhập tiêu đề.', 'err')
    setBusy(true)
    try {
      const p = { title: f.title.trim().slice(0, 120), type: f.type, status: f.status, project_id: f.project_id || null, tags: f.tags.split(',').map(s => s.trim()).filter(Boolean).slice(0, 12), description: f.description.slice(0, 300), cover_key: f.cover_key, goal_words: Math.max(0, +f.goal_words || 0) }
      onSaved(doc ? await updateDoc(doc.id, p) : await createDoc(p)); onClose()
    } catch (e) { toast((e as Error).message, 'err') } finally { setBusy(false) }
  }
  return (
    <Modal title={doc ? 'Sửa thông tin tác phẩm' : 'Tạo tác phẩm mới'} onClose={onClose} wide>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="sm:col-span-2">Tiêu đề<input className="inp mt-1" value={f.title} onChange={e => set({ ...f, title: e.target.value })} maxLength={120} autoFocus /></label>
        <label>Thể loại<select className="inp mt-1" value={f.type} onChange={e => set({ ...f, type: e.target.value as DocType })}>{Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label>Trạng thái<select className="inp mt-1" value={f.status} onChange={e => set({ ...f, status: e.target.value as DocStatus })}>{Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label>Dự án<select className="inp mt-1" value={f.project_id} onChange={e => set({ ...f, project_id: e.target.value })}><option value="">Không thuộc dự án</option>{projects.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
        <label>Mục tiêu số từ<input className="inp mt-1" type="number" min={0} value={f.goal_words} onChange={e => set({ ...f, goal_words: +e.target.value })} /></label>
        <label className="sm:col-span-2">Nhãn (cách nhau bằng dấu phẩy)<input className="inp mt-1" value={f.tags} onChange={e => set({ ...f, tags: e.target.value })} /></label>
        <label className="sm:col-span-2">Mô tả<textarea className="inp mt-1 min-h-[70px]" maxLength={300} value={f.description} onChange={e => set({ ...f, description: e.target.value })} /></label>
        <div className="sm:col-span-2"><span className="mb-1 block">Ảnh bìa</span><CoverPicker value={f.cover_key} onChange={v => set({ ...f, cover_key: v })} /></div>
      </div>
      <div className="mt-4 flex justify-end gap-2"><button className="btn" onClick={onClose}>Hủy</button><button className="btn btn-pri" disabled={busy} onClick={save}>{doc ? 'Lưu' : 'Tạo & bắt đầu viết'}</button></div>
    </Modal>
  )
}

export function ProjectModal({ project, onClose, onSaved }: { project?: Project; onClose: () => void; onSaved: (p: Project) => void }) {
  const toast = useToast()
  const [f, set] = useState({ title: project?.title || '', description: project?.description || '', genre: (project?.genre || 'novel') as DocType, status: (project?.status || 'writing') as ProjStatus, goal_words: project?.goal_words || 0, cover_key: project?.cover_key || 'c7' })
  const save = async () => {
    if (!f.title.trim()) return toast('Hãy nhập tên dự án.', 'err')
    try { const p = { ...f, title: f.title.trim(), goal_words: Math.max(0, +f.goal_words || 0) }; onSaved(project ? await updateProject(project.id, p) : await createProject(p)); onClose() } catch (e) { toast((e as Error).message, 'err') }
  }
  return (
    <Modal title={project ? 'Sửa dự án' : 'Tạo dự án mới'} onClose={onClose} wide>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="sm:col-span-2">Tên dự án<input className="inp mt-1" value={f.title} maxLength={120} onChange={e => set({ ...f, title: e.target.value })} autoFocus /></label>
        <label>Thể loại<select className="inp mt-1" value={f.genre} onChange={e => set({ ...f, genre: e.target.value as DocType })}>{Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label>Trạng thái<select className="inp mt-1" value={f.status} onChange={e => set({ ...f, status: e.target.value as ProjStatus })}>{Object.entries(PROJ_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label className="sm:col-span-2">Mục tiêu số từ<input className="inp mt-1" type="number" min={0} value={f.goal_words} onChange={e => set({ ...f, goal_words: +e.target.value })} /></label>
        <label className="sm:col-span-2">Mô tả<textarea className="inp mt-1 min-h-[70px]" maxLength={300} value={f.description} onChange={e => set({ ...f, description: e.target.value })} /></label>
        <div className="sm:col-span-2"><span className="mb-1 block">Ảnh bìa</span><CoverPicker value={f.cover_key} onChange={v => set({ ...f, cover_key: v })} /></div>
      </div>
      <div className="mt-4 flex justify-end gap-2"><button className="btn" onClick={onClose}>Hủy</button><button className="btn btn-pri" onClick={save}>{project ? 'Lưu' : 'Tạo dự án'}</button></div>
    </Modal>
  )
}
