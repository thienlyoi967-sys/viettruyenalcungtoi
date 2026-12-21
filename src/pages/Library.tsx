import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Library as LibIcon, Plus, Trash2, Pin, Pencil, Filter } from 'lucide-react'
import { Banner, Confirm, Empty, Spinner, useToast } from '../components/ui'
import { DocCard, DocModal } from '../components/forms'
import { listDocs, listProjects, deleteDoc, updateDoc } from '../lib/api'
import { TYPE_LABEL, STATUS_LABEL, type Doc, type Project } from '../lib/types'
import { cx } from '../lib/utils'

export default function LibraryPage() {
  const nav = useNavigate(); const toast = useToast()
  const [docs, setDocs] = useState<Doc[] | null>(null); const [projects, setProjects] = useState<Project[]>([])
  const [type, setType] = useState('all'); const [status, setStatus] = useState('all'); const [tag, setTag] = useState(''); const [sort, setSort] = useState('new')
  const [modal, setModal] = useState<{ doc?: Doc } | null>(null); const [del, setDel] = useState<Doc | null>(null); const [menu, setMenu] = useState<Doc | null>(null)
  const load = () => Promise.all([listDocs(), listProjects()]).then(([d, p]) => { setDocs(d); setProjects(p) }).catch(e => toast(e.message, 'err'))
  useEffect(() => { load() }, []) // eslint-disable-line

  const tags = useMemo(() => [...new Set((docs || []).flatMap(d => d.tags))], [docs])
  const list = useMemo(() => {
    const s: Record<string, (a: Doc, b: Doc) => number> = { new: (a, b) => +new Date(b.updated_at) - +new Date(a.updated_at), old: (a, b) => +new Date(a.updated_at) - +new Date(b.updated_at), az: (a, b) => a.title.localeCompare(b.title, 'vi'), words: (a, b) => b.word_count - a.word_count }
    return (docs || []).filter(d => (type === 'all' || d.type === type) && (status === 'all' || d.status === status) && (!tag || d.tags.includes(tag))).sort((a, b) => +b.pinned - +a.pinned || s[sort](a, b))
  }, [docs, type, status, tag, sort])
  if (!docs) return <Spinner />

  return (
    <div className="space-y-4">
      <Banner img="b-lib" title="Thư Viện" sub="Khám phá, quản lý và tiếp tục những tác phẩm của bạn" icon={<LibIcon size={32} />} quote="Viết nên những câu chuyện của riêng bạn…" />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_240px]">
        <section>
          <div className="mb-3 flex flex-wrap gap-2">
            {[['all', 'Tất Cả'], ...Object.entries(TYPE_LABEL)].map(([k, v]) => <button key={k} className={cx('chip', type === k && 'chip-on')} onClick={() => setType(k)}>{v}</button>)}
            <select className="inp !w-auto" value={sort} onChange={e => setSort(e.target.value)} aria-label="Sắp xếp"><option value="new">Mới nhất</option><option value="old">Cũ nhất</option><option value="az">Tên A-Z</option><option value="words">Nhiều từ nhất</option></select>
          </div>
          {list.length ? (
            <div className="grid gap-3.5 sm:grid-cols-2 2xl:grid-cols-3">{list.map(d => <DocCard key={d.id} d={d} onOpen={() => nav(`/soan-thao/${d.id}`)} onMore={() => setMenu(d)} />)}</div>
          ) : <div className="card"><Empty icon={<LibIcon size={48} />} title={docs.length ? 'Không có tác phẩm phù hợp' : 'Chưa có tác phẩm nào'} text={docs.length ? 'Thử đổi bộ lọc.' : 'Tạo tác phẩm đầu tiên để bắt đầu.'} /></div>}
        </section>
        <aside className="space-y-3">
          <button className="btn btn-pri w-full" onClick={() => setModal({})}><Plus size={18} />Tạo Tác Phẩm Mới</button>
          <div className="card space-y-3">
            <h3 className="flex items-center gap-2 font-bold"><Filter size={16} />Bộ Lọc</h3>
            <div><p className="muted mb-1.5 text-[12px]">Trạng thái</p><div className="flex flex-wrap gap-1.5">{[['all', 'Tất cả'], ...Object.entries(STATUS_LABEL)].map(([k, v]) => <button key={k} className={cx('chip', status === k && 'chip-on')} onClick={() => setStatus(k)}>{v}</button>)}</div></div>
            <div><p className="muted mb-1.5 text-[12px]">Nhãn</p><div className="flex flex-wrap gap-1.5">{tags.length ? tags.map(t => <button key={t} className={cx('chip', tag === t && 'chip-on')} onClick={() => setTag(tag === t ? '' : t)}>{t}</button>) : <span className="muted text-[12.5px]">Chưa có nhãn.</span>}</div></div>
          </div>
        </aside>
      </div>
      {modal && <DocModal doc={modal.doc} projects={projects} onClose={() => setModal(null)} onSaved={d => { load(); if (!modal.doc) nav(`/soan-thao/${d.id}`) }} />}
      {del && <Confirm danger text={`Xóa “${del.title}”? Không thể hoàn tác.`} onNo={() => setDel(null)} onYes={async () => { try { await deleteDoc(del.id, del.title); toast('Đã xóa tác phẩm.'); setDel(null); load() } catch (e) { toast((e as Error).message, 'err') } }} />}
      {menu && (
        <div className="fixed inset-0 z-[90] grid place-items-center bg-black/50 p-4" onClick={() => setMenu(null)}>
          <div className="card w-64 space-y-1 !bg-ink-800" style={{ background: 'var(--solid)' }} onClick={e => e.stopPropagation()}>
            <b className="block truncate px-2">{menu.title}</b>
            <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 hover:bg-white/10" onClick={() => { nav(`/soan-thao/${menu.id}`) }}><Pencil size={16} />Mở để viết</button>
            <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 hover:bg-white/10" onClick={() => { setModal({ doc: menu }); setMenu(null) }}><Pencil size={16} />Sửa thông tin</button>
            <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 hover:bg-white/10" onClick={async () => { await updateDoc(menu.id, { pinned: !menu.pinned }); setMenu(null); load() }}><Pin size={16} />{menu.pinned ? 'Bỏ ghim' : 'Ghim lên đầu'}</button>
            <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-rose-300 hover:bg-white/10" onClick={() => { setDel(menu); setMenu(null) }}><Trash2 size={16} />Xóa</button>
          </div>
        </div>
      )}
    </div>
  )
}
