import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BookOpen, FolderOpen, Plus, FileText, Clock, Pencil, Trash2, Star, CheckCircle2, PenLine } from 'lucide-react'
import { Banner, Confirm, Empty, Spinner, useToast } from '../components/ui'
import { ProjectModal, statusColor, CoverImg } from '../components/forms'
import { StoryBook } from '../components/StoryBook'
import { listDocs, listProjects, deleteProject, createDoc } from '../lib/api'
import { PROJ_LABEL, TYPE_LABEL, type Doc, type Project } from '../lib/types'
import { fmtN, fmtDate, cx } from '../lib/utils'

export default function ProjectsPage() {
  const nav = useNavigate(); const toast = useToast()
  const [projects, setProjects] = useState<Project[] | null>(null); const [docs, setDocs] = useState<Doc[]>([])
  const [tab, setTab] = useState('all'); const [sel, setSel] = useState(''); const [modal, setModal] = useState<{ p?: Project } | null>(null); const [del, setDel] = useState<Project | null>(null); const [book, setBook] = useState<Project | null>(null)
  const load = () => Promise.all([listProjects(), listDocs()]).then(([p, d]) => { setProjects(p); setDocs(d); setSel(s => s || p[0]?.id || '') }).catch(e => toast(e.message, 'err'))
  useEffect(() => { load() }, []) // eslint-disable-line
  const words = (id: string) => docs.filter(d => d.project_id === id).reduce((a, d) => a + d.word_count, 0)
  const list = useMemo(() => (projects || []).filter(p => tab === 'all' || p.status === tab), [projects, tab])
  if (!projects) return <Spinner />
  const cur = projects.find(p => p.id === sel); const curDocs = docs.filter(d => d.project_id === sel).sort((a, b) => +new Date(b.updated_at) - +new Date(a.updated_at))
  const total = docs.filter(d => d.project_id).reduce((a, d) => a + d.word_count, 0)
  const cnt = (s: string) => projects.filter(p => p.status === s).length

  async function continueWriting(p: Project) {
    const d = docs.filter(x => x.project_id === p.id).sort((a, b) => +new Date(b.updated_at) - +new Date(a.updated_at))[0]
    if (d) return nav(`/soan-thao/${d.id}`)
    try { const nd = await createDoc({ title: `${p.title} – Chương 1`, project_id: p.id, type: p.genre, cover_key: p.cover_key, status: 'writing' }); nav(`/soan-thao/${nd.id}`) } catch (e) { toast((e as Error).message, 'err') }
  }

  return (
    <div className="space-y-4">
      <Banner tall img="b-proj" title="Dự Án Của Tôi" sub="Quản lý tất cả dự án sáng tác của bạn tại đây!" icon={<FolderOpen size={32} />} quote="Mỗi dự án, là một hành trình sáng tạo…">
        <button className="btn btn-pri" onClick={() => setModal({})}><Plus size={18} />Tạo Dự Án Mới</button>
      </Banner>
      <div className="-mt-12 relative z-10 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[[<FileText size={20} />, projects.length, 'Tổng dự án'], [<PenLine size={20} />, cnt('writing'), 'Đang sáng tác'], [<CheckCircle2 size={20} />, cnt('done'), 'Đã hoàn thành'], [<Star size={20} />, fmtN(total), 'Tổng số từ']].map(([ic, n, l], i) => (
          <div key={i} className="card flex items-center gap-3 !py-3"><span className="grid h-11 w-11 place-items-center rounded-full bg-neon-500/25 text-neon-300">{ic}</span><div><b className="block text-lg leading-none">{n}</b><span className="muted text-[12.5px]">{l}</span></div></div>
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_280px]">
        <section>
          <div className="mb-3 flex flex-wrap gap-2">{[['all', `Tất Cả (${projects.length})`], ['writing', `Đang Sáng Tác (${cnt('writing')})`], ['done', `Đã Hoàn Thành (${cnt('done')})`], ['archived', `Lưu Trữ (${cnt('archived')})`]].map(([k, v]) => <button key={k} className={cx('chip', tab === k && 'chip-on')} onClick={() => setTab(k)}>{v}</button>)}</div>
          {list.length ? <div className="grid gap-3.5 sm:grid-cols-2 2xl:grid-cols-3">{list.map(p => (
            <div key={p.id} role="button" tabIndex={0} onClick={() => setSel(p.id)} onKeyDown={e => e.key === 'Enter' && setSel(p.id)} className={cx('overflow-hidden rounded-2xl border text-left transition hover:-translate-y-0.5', sel === p.id && 'ring-2 ring-sky-400')} style={{ borderColor: 'var(--line)', background: 'var(--panel)' }}>
              <div className="relative h-28"><CoverImg k={p.cover_key} className="h-full w-full object-cover" /><span className={cx('badge absolute right-2.5 top-2.5', statusColor(p.status))}>{PROJ_LABEL[p.status]}</span></div>
              <div className="space-y-1 p-3"><b className="block truncate">{p.title}</b><p className="muted line-clamp-2 min-h-[2.6em] text-[12.5px]">{p.description || TYPE_LABEL[p.genre]}</p>
                {p.goal_words > 0 && <div className="h-1.5 overflow-hidden rounded bg-white/10"><i className="block h-full bg-neon-500" style={{ width: `${Math.min(100, words(p.id) / p.goal_words * 100)}%` }} /></div>}
                <div className="muted flex gap-3 pt-1 text-[12px]"><span className="inline-flex items-center gap-1"><FileText size={13} />{fmtN(words(p.id))} từ</span><span className="inline-flex items-center gap-1"><Clock size={13} />{fmtDate(p.updated_at)}</span></div></div>
            </div>))}</div> : <div className="card"><Empty icon={<FolderOpen size={48} />} title="Chưa có dự án" text="Nhóm các tác phẩm vào một dự án để theo dõi tiến độ." /></div>}
        </section>
        <aside className="card space-y-3 self-start">
          {cur ? (<>
            <CoverImg k={cur.cover_key} className="h-32 w-full rounded-xl object-cover" />
            <div><b className="block text-[16px]">{cur.title}</b><span className="muted text-[12.5px]">{TYPE_LABEL[cur.genre]}</span></div>
            <p className="muted text-[12.5px]">{cur.description || 'Chưa có mô tả.'}</p>
            <dl className="space-y-1.5 text-[13px]">{[['Trạng thái', PROJ_LABEL[cur.status]], ['Số từ', words(cur.id).toLocaleString('vi-VN')], ['Cập nhật', fmtDate(cur.updated_at)], ['Số tác phẩm', String(curDocs.length)]].map(([a, b]) => <div key={a} className="flex justify-between"><dt className="muted">{a}</dt><dd className="font-semibold">{b}</dd></div>)}</dl>
            {curDocs.length > 0 && <ul className="space-y-1 text-[13px]">{curDocs.slice(0, 5).map(d => <li key={d.id}><button className="w-full truncate rounded-lg px-2 py-1 text-left hover:bg-white/10" onClick={() => nav(`/soan-thao/${d.id}`)}>{d.title}</button></li>)}</ul>}
            <button className="btn btn-pri w-full" onClick={() => continueWriting(cur)}>Tiếp Tục Viết <PenLine size={16} /></button>
            <button className="btn w-full" onClick={() => setBook(cur)}><BookOpen size={16} />Sổ Truyện (nhân vật, địa điểm)</button>
            <div className="grid grid-cols-2 gap-2"><button className="btn btn-sm" onClick={() => setModal({ p: cur })}><Pencil size={14} />Chỉnh Sửa</button><button className="btn btn-sm" onClick={() => nav('/thu-vien')}>Xem Chi Tiết</button></div>
            <button className="btn w-full !border-rose-500/40 text-rose-300" onClick={() => setDel(cur)}><Trash2 size={16} />Xóa Dự Án</button>
          </>) : <p className="muted text-[13px]">Chọn một dự án để xem chi tiết.</p>}
        </aside>
      </div>
      {modal && <ProjectModal project={modal.p} onClose={() => setModal(null)} onSaved={p => { setSel(p.id); load() }} />}
      {book && <StoryBook project={book} onClose={() => setBook(null)} />}
      {del && <Confirm danger text={`Xóa dự án “${del.title}”? Các tác phẩm trong dự án vẫn được giữ lại.`} onNo={() => setDel(null)} onYes={async () => { try { await deleteProject(del.id, del.title); setDel(null); setSel(''); load() } catch (e) { toast((e as Error).message, 'err') } }} />}
    </div>
  )
}
