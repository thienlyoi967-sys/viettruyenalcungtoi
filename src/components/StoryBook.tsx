import type React from 'react'
import { useEffect, useState } from 'react'
import { Plus, Pencil, Trash2, UserRound, MapPin, CornerDownLeft } from 'lucide-react'
import { Modal, Spinner, useToast } from './ui'
import { listNotes, saveNote, deleteNote } from '../lib/api'
import type { StoryNote } from '../lib/types'
import { cx } from '../lib/utils'

type Kind = 'character' | 'place'
const EMPTY = { name: '', age: '', appearance: '', personality: '', relations: '', description: '' }

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => <label className="block text-[13px]"><span className="muted mb-1 block">{label}</span>{children}</label>

/** Sổ truyện của một dự án: thẻ nhân vật và địa điểm. Nếu có onInsert, bấm "Chèn tên" sẽ đưa tên vào bài đang viết. */
export function StoryBook({ project, onClose, onInsert }: { project: { id: string; title: string }; onClose: () => void; onInsert?: (name: string) => void }) {
  const toast = useToast()
  const [notes, setNotes] = useState<StoryNote[] | null>(null)
  const [kind, setKind] = useState<Kind>('character')
  const [edit, setEdit] = useState<(Partial<StoryNote> & typeof EMPTY) | null>(null)
  const [busy, setBusy] = useState(false)
  const load = () => listNotes(project.id).then(setNotes).catch(e => { toast(e.message, 'err'); setNotes([]) })
  useEffect(() => { load() }, [project.id])

  const list = (notes || []).filter(n => n.kind === kind)
  const nCh = (notes || []).filter(n => n.kind === 'character').length
  const nPl = (notes || []).filter(n => n.kind === 'place').length

  async function submit(e: React.FormEvent) {
    e.preventDefault(); if (!edit) return
    if (!edit.name.trim()) return toast('Hãy nhập tên.', 'err')
    setBusy(true)
    try { await saveNote({ ...edit, project_id: project.id, kind }); setEdit(null); await load(); toast('Đã lưu vào sổ truyện.') }
    catch (er) { toast((er as Error).message, 'err') } finally { setBusy(false) }
  }
  async function remove(n: StoryNote) {
    if (!confirm(`Xóa “${n.name}” khỏi sổ truyện?`)) return
    try { await deleteNote(n.id); await load() } catch (er) { toast((er as Error).message, 'err') }
  }

  return (
    <Modal title={`Sổ truyện · ${project.title}`} onClose={onClose} wide>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button className={cx('chip', kind === 'character' && 'chip-on')} onClick={() => { setKind('character'); setEdit(null) }}><UserRound size={14} className="mr-1 inline" />Nhân vật ({nCh})</button>
        <button className={cx('chip', kind === 'place' && 'chip-on')} onClick={() => { setKind('place'); setEdit(null) }}><MapPin size={14} className="mr-1 inline" />Địa điểm ({nPl})</button>
        {!edit && <button className="btn btn-pri btn-sm ml-auto" onClick={() => setEdit({ ...EMPTY })}><Plus size={15} />{kind === 'character' ? 'Thêm nhân vật' : 'Thêm địa điểm'}</button>}
      </div>

      {edit ? (
        <form onSubmit={submit} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
            <Field label={kind === 'character' ? 'Tên nhân vật *' : 'Tên địa điểm *'}><input className="input" value={edit.name} maxLength={80} autoFocus onChange={e => setEdit({ ...edit, name: e.target.value })} /></Field>
            {kind === 'character' && <Field label="Tuổi"><input className="input" value={edit.age} maxLength={40} onChange={e => setEdit({ ...edit, age: e.target.value })} placeholder="VD: 17" /></Field>}
          </div>
          {kind === 'character' ? <>
            <Field label="Ngoại hình"><textarea className="inp min-h-[64px]" value={edit.appearance} maxLength={800} onChange={e => setEdit({ ...edit, appearance: e.target.value })} placeholder="Chiều cao, màu tóc, màu mắt, nét đặc trưng…" /></Field>
            <Field label="Tính cách"><textarea className="inp min-h-[64px]" value={edit.personality} maxLength={800} onChange={e => setEdit({ ...edit, personality: e.target.value })} placeholder="Điểm mạnh, điểm yếu, cách nói chuyện…" /></Field>
            <Field label="Quan hệ"><textarea className="inp min-h-[64px]" value={edit.relations} maxLength={800} onChange={e => setEdit({ ...edit, relations: e.target.value })} placeholder="VD: em gái của A, bạn thân của B, kẻ thù của C…" /></Field>
          </> : <Field label="Mô tả"><textarea className="inp min-h-[110px]" value={edit.description} maxLength={1200} onChange={e => setEdit({ ...edit, description: e.target.value })} placeholder="Khung cảnh, không khí, vị trí, những chi tiết đặc biệt…" /></Field>}
          <div className="flex justify-end gap-2"><button type="button" className="btn" onClick={() => setEdit(null)}>Hủy</button><button className="btn btn-pri" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu'}</button></div>
        </form>
      ) : notes === null ? <Spinner /> : list.length ? (
        <ul className="space-y-2">{list.map(n => (
          <li key={n.id} className="rounded-xl border p-3" style={{ borderColor: 'var(--line)' }}>
            <div className="flex flex-wrap items-center gap-2">
              <b className="text-[15px]">{n.name}</b>{n.age && <span className="muted text-[12.5px]">· {n.age} tuổi</span>}
              <span className="ml-auto flex gap-1">
                {onInsert && <button className="btn btn-sm" onClick={() => onInsert(n.name)} title="Chèn tên vào bài đang viết"><CornerDownLeft size={14} />Chèn tên</button>}
                <button className="btn btn-sm" aria-label="Sửa" onClick={() => setEdit({ ...EMPTY, ...n })}><Pencil size={14} /></button>
                <button className="btn btn-sm text-rose-300" aria-label="Xóa" onClick={() => remove(n)}><Trash2 size={14} /></button>
              </span>
            </div>
            <dl className="muted mt-1 space-y-0.5 text-[13px]">
              {n.appearance && <div><b>Ngoại hình:</b> {n.appearance}</div>}
              {n.personality && <div><b>Tính cách:</b> {n.personality}</div>}
              {n.relations && <div><b>Quan hệ:</b> {n.relations}</div>}
              {n.description && <div>{n.description}</div>}
            </dl>
          </li>))}
        </ul>
      ) : <p className="muted py-6 text-center text-[13.5px]">Chưa có {kind === 'character' ? 'nhân vật' : 'địa điểm'} nào. Bấm nút thêm ở trên để bắt đầu. AI sẽ đọc sổ này để viết đúng tên và tính cách.</p>}
    </Modal>
  )
}
