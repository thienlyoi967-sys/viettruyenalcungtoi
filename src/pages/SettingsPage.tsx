import type React from 'react'
import { useRef, useState } from 'react'
import { Settings as SIcon, Palette, PenLine, Bot, User, ShieldCheck, MoreHorizontal, Sun, Moon, Sparkles, Plus, Info, Trash2, Download } from 'lucide-react'
import { Banner, Confirm, Modal, useToast } from '../components/ui'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'
import { uploadAvatar, listDocs } from '../lib/api'
import { cx, download } from '../lib/utils'

const ACCENTS = ['#7c4dff', '#2563eb', '#38bdf8', '#ec4899', '#f59e0b', '#10b981']
const Toggle = ({ on, set, label }: { on: boolean; set: (v: boolean) => void; label: string }) => <button role="switch" aria-checked={on} aria-label={label} onClick={() => set(!on)} className={cx('relative h-7 w-12 flex-none rounded-full transition', on ? 'bg-neon-500' : 'bg-white/20')}><i className={cx('absolute top-0.5 h-6 w-6 rounded-full bg-white transition-all', on ? 'left-[22px]' : 'left-0.5')} /></button>

export default function SettingsPage() {
  const { settings: s, saveSettings, profile, saveProfile, session, signOut } = useAuth(); const toast = useToast()
  const [tab, setTab] = useState('ui'); const [name, setName] = useState(profile?.display_name || ''); const [pw, setPw] = useState(false); const [np, setNp] = useState(''); const [del, setDel] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const tabs = [['ui', 'Giao Diện', Palette], ['ed', 'Trình Soạn Thảo', PenLine], ['ai', 'Trợ Lý AI', Bot], ['acc', 'Tài Khoản', User], ['sec', 'Bảo Mật', ShieldCheck], ['more', 'Khác', MoreHorizontal]] as const
  const go = (k: string) => { setTab(k); document.getElementById('set-' + k)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
  const Row = ({ t, d, children }: { t: string; d?: string; children: React.ReactNode }) => <div className="flex items-center gap-3 py-2.5"><div className="min-w-0 flex-1"><b className="block">{t}</b>{d && <span className="muted text-[12.5px]">{d}</span>}</div>{children}</div>

  async function avatar(f: File) { if (f.size > 2e6 || !f.type.startsWith('image/')) return toast('Chọn ảnh dưới 2MB.', 'err'); try { await saveProfile({ avatar_url: await uploadAvatar(f) }); toast('Đã đổi ảnh đại diện.') } catch (e) { toast((e as Error).message, 'err') } }
  async function exportAll() { const d = await listDocs(); download('conan-writer-du-lieu.json', JSON.stringify({ exported_at: new Date().toISOString(), documents: d }, null, 2), 'application/json'); toast('Đã xuất dữ liệu.') }

  return (
    <div className="space-y-4">
      <Banner img="b-set" title="Cài đặt" sub="Tùy chỉnh trải nghiệm của bạn trên Conan Writer" icon={<SIcon size={32} />} quote="Viết nên những ước mơ lớn…" />
      <div className="flex flex-wrap gap-2">{tabs.map(([k, l, I]) => <button key={k} className={cx('chip !min-h-[42px] !px-5', tab === k && 'chip-on')} onClick={() => go(k)}><I size={17} />{l}</button>)}</div>
      <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_140px]">
        <section id="set-ui" className="card scroll-mt-24"><h3 className="font-bold">Giao diện & Hiển thị</h3>
          <p className="mb-2 mt-3 text-[13px]">Chế độ giao diện</p><div className="grid grid-cols-3 gap-2">{[['light', 'Sáng', Sun], ['dark', 'Tối', Moon], ['auto', 'Tự động', Sparkles]].map(([k, l, I]) => { const Ic = I as typeof Sun; return <button key={k as string} aria-pressed={s.theme === k} onClick={() => saveSettings({ theme: k as 'dark' })} className={cx('btn flex-col !min-h-[64px]', s.theme === k && '!border-sky-400 !bg-neon-500/30')}><Ic size={20} />{l as string}</button> })}</div>
          <p className="mb-2 mt-4 text-[13px]">Màu chủ đạo</p><div className="flex gap-2.5">{ACCENTS.map(c => <button key={c} aria-label={`Màu ${c}`} aria-pressed={s.accent === c} onClick={() => saveSettings({ accent: c })} className={cx('h-8 w-8 rounded-full border-2', s.accent === c ? 'border-white' : 'border-transparent')} style={{ background: c }} />)}<label className="grid h-8 w-8 cursor-pointer place-items-center rounded-full border border-dashed" title="Chọn màu khác"><Plus size={15} /><input type="color" className="sr-only" value={s.accent} onChange={e => saveSettings({ accent: e.target.value })} /></label></div>
          <p className="mb-2 mt-4 text-[13px]">Kích thước chữ</p><div className="grid grid-cols-3 gap-2">{[['sm', 'Nhỏ'], ['md', 'Trung bình'], ['lg', 'Lớn']].map(([k, l]) => <button key={k} className={cx('btn', s.font_size === k && '!border-sky-400 !bg-neon-500/30')} aria-pressed={s.font_size === k} onClick={() => saveSettings({ font_size: k as 'md' })}>{l}</button>)}</div>
          <Row t="Ngôn ngữ"><span className="chip">🇻🇳 Tiếng Việt</span></Row></section>
        <section id="set-ed" className="card scroll-mt-24"><h3 className="font-bold">Cài đặt Trình Soạn Thảo</h3>
          <Row t="Chế độ tập trung" d="Ẩn thanh bên, chỉ hiển thị trình soạn thảo"><Toggle label="Chế độ tập trung" on={s.focus_default} set={v => saveSettings({ focus_default: v })} /></Row>
          <Row t="Tự động lưu" d="Lưu bài viết tự động mỗi vài giây"><Toggle label="Tự động lưu" on={s.autosave} set={v => saveSettings({ autosave: v })} /></Row>
          <Row t="Đếm từ" d="Hiển thị số từ, ký tự khi viết"><Toggle label="Đếm từ" on={s.word_count} set={v => saveSettings({ word_count: v })} /></Row>
          <Row t="Font chữ"><select className="inp !w-40" value={s.editor_font} onChange={e => saveSettings({ editor_font: e.target.value })} aria-label="Font chữ">{['Inter', 'Lora', 'Merriweather', 'Be Vietnam Pro'].map(f => <option key={f}>{f}</option>)}</select></Row></section>
        <aside className="hidden overflow-hidden rounded-2xl xl:block"><img src="/img/side.jpg" alt="Viết là sống… Sáng tạo là bất tận…" className="h-full w-full object-cover" /></aside>
      </div>
      <div className="grid gap-3 xl:grid-cols-3">
        <section id="set-ai" className="card scroll-mt-24"><h3 className="font-bold">Cài đặt Trợ Lý AI</h3>
          <Row t="Giới hạn mỗi ngày" d="0 = theo giới hạn của máy chủ"><input type="number" min={0} className="inp !w-24" value={s.ai_daily_limit} onChange={e => saveSettings({ ai_daily_limit: Math.max(0, +e.target.value || 0) })} aria-label="Giới hạn AI mỗi ngày" /></Row>
          <Row t="Ngôn ngữ AI"><select className="inp !w-40" value={s.ai_lang} onChange={e => saveSettings({ ai_lang: e.target.value })} aria-label="Ngôn ngữ AI"><option value="vi">Tiếng Việt</option><option value="en">English</option></select></Row>
          <Row t="Phong cách phản hồi"><select className="inp !w-40" value={s.ai_style} onChange={e => saveSettings({ ai_style: e.target.value })} aria-label="Phong cách"><option value="friendly">Thân thiện & Sáng tạo</option><option value="formal">Trang trọng</option><option value="concise">Ngắn gọn</option></select></Row></section>
        <section id="set-acc" className="card scroll-mt-24"><h3 className="font-bold">Tài Khoản & Quyền Riêng Tư</h3>
          <div className="mt-3 flex gap-4"><div className="text-center"><img src={profile?.avatar_url || '/img/avatar.jpg'} alt="" className="h-20 w-20 rounded-full object-cover" /><button className="btn btn-sm mt-2" onClick={() => file.current?.click()}>Thay ảnh</button><input ref={file} type="file" accept="image/*" hidden onChange={e => e.target.files?.[0] && avatar(e.target.files[0])} /></div>
            <div className="flex-1 space-y-2"><label className="block text-[13px]">Tên hiển thị<input className="inp mt-1" value={name} maxLength={40} onChange={e => setName(e.target.value)} onBlur={() => name.trim() && name !== profile?.display_name && saveProfile({ display_name: name.trim() }).then(() => toast('Đã lưu tên.'))} /></label><label className="block text-[13px]">Email<input className="inp mt-1 opacity-70" value={session?.user.email || ''} readOnly /></label></div></div></section>
        <section id="set-more" className="card scroll-mt-24"><h3 className="flex items-center gap-2 font-bold"><Info size={17} className="text-sky-300" />Thông tin phiên bản</h3><p className="mt-2 font-semibold">CONAN WRITER – v1.0.0</p><p className="muted text-[13px]">Sáng tạo không giới hạn ✨</p>
          <div className="mt-3 flex flex-wrap gap-2"><button className="btn btn-sm" onClick={exportAll}><Download size={15} />Xuất dữ liệu (JSON)</button></div></section>
      </div>
      <section id="set-sec" className="card scroll-mt-24"><h3 className="font-bold">Bảo Mật & Quyền Riêng Tư</h3>
        <Row t="Đổi mật khẩu" d="Mật khẩu mới tối thiểu 8 ký tự"><button className="btn btn-sm" onClick={() => setPw(true)}>Thay đổi</button></Row>
        <Row t="Đăng xuất" d="Kết thúc phiên đăng nhập trên thiết bị này"><button className="btn btn-sm" onClick={signOut}>Đăng xuất</button></Row>
        <Row t="Quyền riêng tư dữ liệu" d="Tác phẩm của bạn chỉ mình bạn đọc được (bảo vệ bằng RLS). Nội dung chỉ gửi cho AI khi bạn bấm nút AI."><span className="badge bg-emerald-600">Riêng tư</span></Row></section>
      {pw && <Modal title="Đổi mật khẩu" onClose={() => setPw(false)}><input type="password" className="inp" placeholder="Mật khẩu mới (≥ 8 ký tự)" value={np} onChange={e => setNp(e.target.value)} autoComplete="new-password" aria-label="Mật khẩu mới" /><div className="mt-4 flex justify-end gap-2"><button className="btn" onClick={() => setPw(false)}>Hủy</button><button className="btn btn-pri" onClick={async () => { if (np.length < 8) return toast('Mật khẩu cần ít nhất 8 ký tự.', 'err'); const { error } = await supabase.auth.updateUser({ password: np }); if (error) toast(error.message, 'err'); else { toast('Đã đổi mật khẩu.'); setPw(false); setNp('') } }}>Lưu</button></div></Modal>}
      {del && <Confirm danger text="Xóa tài khoản cần thực hiện qua quản trị Supabase để đảm bảo xóa sạch dữ liệu." onYes={() => setDel(false)} onNo={() => setDel(false)} />}
      <p className="hidden"><Trash2 /></p>
    </div>
  )
}
