import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BarChart3, Feather, FileText, Clock, Trophy, Zap, Bot, Target, Check, Trash2, Plus, Sparkles } from 'lucide-react'
import { Banner, Spinner, useToast } from '../components/ui'
import { LineChart, Donut } from '../components/charts'
import { addGoal, askAI, deleteGoal, listActivity, listDocs, listGoals, listProjects, sessionsSince, toggleGoal, unlock, unlocked, wordsByDay, streak } from '../lib/api'
import { useAuth } from '../lib/auth'
import type { Activity, Doc, Goal, Project, Session } from '../lib/types'
import { TYPE_LABEL } from '../lib/types'
import { fmtDur, fmtN, rel, cx } from '../lib/utils'

const ACH = [
  { code: 'first', name: 'Nhà Văn Trẻ', sub: '5 tác phẩm', img: 1, ok: (c: C) => c.docs >= 5 }, { code: 'pro', name: 'Sáng Tác Pro', sub: '50K từ', img: 2, ok: (c: C) => c.words >= 50000 },
  { code: 'peak', name: 'Đỉnh Cao', sub: '100K từ', img: 3, ok: (c: C) => c.words >= 100000 }, { code: 'step', name: 'Tiến Bước', sub: '10 dự án', img: 4, ok: (c: C) => c.projects >= 10 }
]
type C = { docs: number; words: number; projects: number }
const COLORS = ['#8b6bff', '#3b82f6', '#10b981', '#f59e0b']

export default function StatsPage() {
  const nav = useNavigate(); const toast = useToast(); const { settings } = useAuth()
  const [range, setRange] = useState(30); const [docs, setDocs] = useState<Doc[] | null>(null); const [projects, setProjects] = useState<Project[]>([]); const [ses, setSes] = useState<Session[]>([])
  const [goals, setGoals] = useState<Goal[]>([]); const [acts, setActs] = useState<Activity[]>([]); const [got, setGot] = useState<string[]>([]); const [note, setNote] = useState(''); const [gtxt, setGtxt] = useState(''); const [nb, setNb] = useState(false)
  useEffect(() => { Promise.all([listDocs(), listProjects(), listGoals(), listActivity(8), unlocked()]).then(([d, p, g, a, u]) => { setDocs(d); setProjects(p); setGoals(g); setActs(a); setGot(u) }).catch(e => toast(e.message, 'err')) }, []) // eslint-disable-line
  useEffect(() => { sessionsSince(range === 365 ? 365 : range).then(setSes).catch(() => {}) }, [range])
  const totals = useMemo(() => ({ docs: docs?.length || 0, words: (docs || []).reduce((a, d) => a + d.word_count, 0), projects: projects.length }), [docs, projects])
  useEffect(() => { if (!docs) return; ACH.forEach(a => { if (a.ok(totals) && !got.includes(a.code)) { unlock(a.code, a.name).then(() => setGot(g => [...g, a.code])).catch(() => {}) } }) }, [docs, totals]) // eslint-disable-line
  if (!docs) return <Spinner />
  const secs = ses.reduce((a, s) => a + s.seconds, 0); const added = ses.reduce((a, s) => a + s.words_added, 0)
  const byType = (Object.keys(TYPE_LABEL) as (keyof typeof TYPE_LABEL)[]).map((k, i) => ({ label: TYPE_LABEL[k], value: docs.filter(d => d.type === k).length, color: COLORS[i] }))
  const done = goals.filter(g => g.done).length

  async function aiNote() {
    setNb(true)
    try { const r = await askAI({ task: 'analyze', prompt: 'Viết nhận xét ngắn (3-4 câu) khích lệ dựa trên số liệu sáng tác thật sau, không bịa thêm số liệu.', context: `Số tác phẩm: ${totals.docs}; tổng số từ: ${totals.words}; số từ viết trong ${range} ngày: ${added}; thời gian viết: ${fmtDur(secs)}; chuỗi ngày viết liên tiếp: ${streak(ses)}.`, style: settings.ai_style, lang: settings.ai_lang }); setNote(r.text) } catch (e) { toast((e as Error).message, 'err') } finally { setNb(false) }
  }
  return (
    <div className="space-y-4">
      <Banner img="b-stats" title="Thống Kê" sub="Theo dõi hành trình sáng tác và khám phá những thành tựu của bạn!" icon={<BarChart3 size={32} />} quote="Viết nên những ước mơ lớn…" />
      <div className="-mt-8 relative z-10 grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[[Feather, totals.docs, 'Tác phẩm', `${docs.filter(d => d.status === 'done').length} hoàn thành`], [FileText, fmtN(totals.words), 'Tổng số từ', `+${fmtN(added)} (${range} ngày)`], [Clock, fmtDur(secs), 'Thời gian sáng tác', `${range} ngày qua`], [Trophy, projects.filter(p => p.status === 'done').length, 'Dự án hoàn thành', `Chuỗi ${streak(ses)} ngày viết`]].map(([I, n, l, s], i) => { const Ic = I as typeof Feather; return <div key={i} className="card flex items-center gap-3"><span className="grid h-12 w-12 flex-none place-items-center rounded-xl bg-neon-500/20 text-neon-300"><Ic size={24} /></span><div><b className="block text-2xl leading-none">{n as string}</b><span className="muted text-[12.5px]">{l as string}</span><span className="block text-[11.5px] text-emerald-400">{s as string}</span></div></div> })}
      </div>
      <div className="grid gap-3 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_270px]">
        <section className="card"><div className="mb-2 flex flex-wrap items-center gap-2"><h3 className="flex flex-1 items-center gap-2 font-bold"><BarChart3 size={17} className="text-neon-300" />Biểu Đồ Sáng Tác</h3>{[[7, '7 ngày'], [30, '30 ngày'], [90, '3 tháng'], [365, '1 năm']].map(([k, v]) => <button key={k} className={cx('chip !min-h-[30px]', range === k && 'chip-on')} onClick={() => setRange(+k)}>{v}</button>)}</div><LineChart data={wordsByDay(ses, range === 365 ? 52 : range).slice(-(range === 365 ? 52 : range))} /></section>
        <section className="card"><h3 className="mb-2 flex items-center gap-2 font-bold"><Target size={17} className="text-neon-300" />Thể Loại Yêu Thích</h3><Donut parts={byType} /></section>
        <aside className="space-y-3">
          <section className="card"><h3 className="mb-2 flex items-center gap-2 font-bold"><Bot size={17} className="text-sky-300" />Nhận Xét AI</h3><p className="text-[13.5px] leading-relaxed">{note ? `“${note}”` : <span className="muted">Nhận xét do AI viết từ số liệu thật của bạn.</span>}</p><button className="btn btn-sm mt-2 w-full" disabled={nb} onClick={aiNote}><Sparkles size={15} />{nb ? 'Đang viết…' : note ? 'Tạo nhận xét mới' : 'Tạo nhận xét'}</button></section>
          <section className="card"><h3 className="mb-2 flex items-center gap-2 font-bold"><Target size={17} className="text-rose-300" />Mục Tiêu Của Bạn</h3>
            {goals.map(g => <div key={g.id} className="flex items-center gap-2 py-1 text-[13px]"><button className={cx('grid h-5 w-5 flex-none place-items-center rounded border', g.done && 'border-emerald-500 bg-emerald-500')} aria-label="Đánh dấu hoàn thành" onClick={async () => { await toggleGoal(g.id, !g.done); setGoals(l => l.map(x => x.id === g.id ? { ...x, done: !x.done } : x)) }}>{g.done && <Check size={13} />}</button><span className={cx('flex-1', g.done && 'line-through opacity-60')}>{g.text}</span><button aria-label="Xóa mục tiêu" onClick={async () => { await deleteGoal(g.id); setGoals(l => l.filter(x => x.id !== g.id)) }}><Trash2 size={14} className="muted" /></button></div>)}
            {goals.length > 0 && <div className="mt-1.5 h-2 overflow-hidden rounded bg-white/10"><i className="block h-full bg-gradient-to-r from-neon-500 to-sky2-500" style={{ width: `${done / goals.length * 100}%` }} /></div>}
            <form className="mt-2 flex gap-2" onSubmit={async e => { e.preventDefault(); if (!gtxt.trim()) return; const g = await addGoal(gtxt.trim().slice(0, 80)); setGoals(l => [...l, g]); setGtxt('') }}><input className="inp !min-h-[38px]" placeholder="Thêm mục tiêu..." value={gtxt} maxLength={80} onChange={e => setGtxt(e.target.value)} aria-label="Mục tiêu mới" /><button className="btn btn-pri !px-3" aria-label="Thêm"><Plus size={16} /></button></form></section>
        </aside>
      </div>
      <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_270px]">
        <section className="card"><h3 className="mb-2 flex items-center gap-2 font-bold"><Zap size={17} className="text-sky-300" />Hoạt Động Gần Đây</h3>{acts.length ? acts.map(a => <div key={a.id} className="flex items-center gap-3 border-t py-2 text-[13px]" style={{ borderColor: 'var(--line)' }}><span className="flex-1">{a.text}</span><span className="muted text-[12px]">{rel(a.created_at)}</span></div>) : <p className="muted text-[13px]">Chưa có hoạt động nào.</p>}</section>
        <section className="card"><h3 className="mb-2 flex items-center gap-2 font-bold"><Trophy size={17} className="text-amber-300" />Huy Hiệu & Thành Tựu</h3><div className="grid grid-cols-4 gap-2 text-center">{ACH.map(a => { const ok = got.includes(a.code); return <div key={a.code} className={cx(!ok && 'opacity-50 grayscale')}><img src={`/img/badge${a.img}.jpg`} alt="" className="mx-auto w-full max-w-[72px]" style={{ mixBlendMode: 'screen' }} /><b className="block text-[12px]">{a.name}</b><span className="muted text-[11px]">({a.sub})</span></div> })}</div></section>
        <button className="overflow-hidden rounded-2xl" onClick={() => nav('/soan-thao')}><img src="/img/cta.jpg" alt="Viết tiếp ước mơ của bạn" className="h-full w-full object-cover" /></button>
      </div>
    </div>
  )
}
