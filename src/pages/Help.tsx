import { useMemo, useState } from 'react'
import { HelpCircle, Zap, BookOpen, Mail, Bug, ChevronRight, Headphones, Play } from 'lucide-react'
import { Banner, Modal, useToast } from '../components/ui'
import { sendFeedback } from '../lib/api'

const FAQ = [
  ['Làm thế nào để sử dụng Trợ lý AI?', 'Vào “Trợ Lý AI”, chọn một tính năng hoặc nhập yêu cầu rồi gửi. Trong trình soạn thảo, bôi đen đoạn văn và bấm một nút ở panel Trợ Lý AI. AI không tự sửa bài: bạn chọn “Chèn vào bài” hoặc “Thay đoạn đã chọn”, bản gốc được lưu thành phiên bản trước đó.'],
  ['Có thể xuất bài viết thành file không?', 'Có. Trong trình soạn thảo bấm “Xuất file” để tải .txt, .md, .html hoặc mở hộp thoại in và chọn “Lưu thành PDF”.'],
  ['Dữ liệu của tôi có được bảo vệ không?', 'Mỗi tài khoản chỉ đọc và ghi được dữ liệu của chính mình nhờ Row Level Security. Khóa AI nằm ở máy chủ, không có trong trình duyệt. Nội dung chỉ gửi cho AI khi bạn bấm nút AI.'],
  ['Làm sao để tạo dự án mới?', 'Vào “Dự Án Của Tôi” rồi bấm “Tạo Dự Án Mới”. Sau đó gắn tác phẩm vào dự án trong phần thông tin tác phẩm.'],
  ['Tôi có thể đổi giao diện không?', 'Có. Vào “Cài Đặt” để đổi chế độ sáng/tối/tự động, màu chủ đạo, cỡ chữ và font chữ soạn thảo.'],
  ['Phiên bản cũ của bài viết nằm ở đâu?', 'Trong trình soạn thảo bấm “Phiên bản”. Bạn có thể lưu thêm hoặc khôi phục một phiên bản.']
]
const GUIDE = ['Tạo tác phẩm ở “Thư Viện” hoặc “Trình Soạn Thảo”.', 'Viết trong trình soạn thảo; bài được tự động lưu.', 'Dùng Tiêu đề 1–3 để tạo dàn ý ở cột bên trái.', 'Bấm một nút ở Trợ Lý AI để nhờ AI hỗ trợ, rồi chọn chèn hoặc thay.', 'Xem tiến độ ở “Thống Kê” và đặt mục tiêu.', 'Xuất bài ở nút “Xuất file”.']

export default function HelpPage() {
  const toast = useToast(); const [q, setQ] = useState(''); const [sub, setSub] = useState(''); const [open, setOpen] = useState<number | null>(null); const [guide, setGuide] = useState(false); const [bug, setBug] = useState(false); const [msg, setMsg] = useState('')
  const hits = useMemo(() => q.trim() ? FAQ.filter(f => (f[0] + f[1]).toLowerCase().includes(q.trim().toLowerCase())) : [], [q])
  const show = sub ? hits : []
  return (
    <div className="space-y-4">
      <Banner tall img="b-help" title="Trợ giúp" sub="Bạn cần hỗ trợ? Chúng tôi luôn ở đây để giúp bạn!" icon={<Headphones size={32} />} quote="Cùng Conan Writer, biến ý tưởng thành những câu chuyện tuyệt vời!" />
      <div className="-mt-16 relative z-10 grid gap-4 xl:grid-cols-[minmax(0,1fr)_260px]">
        <section className="card flex items-center gap-4"><img src="/img/owl.jpg" alt="" className="hidden h-32 rounded-2xl md:block" /><div className="flex-1"><h2 className="text-xl font-bold">Có bất kỳ câu hỏi nào?</h2><p className="muted mb-3">Hãy tìm kiếm hoặc khám phá các hướng dẫn bên dưới nhé!</p>
          <form className="flex gap-2" onSubmit={e => { e.preventDefault(); setSub(q) }}><input className="inp" placeholder="Tìm kiếm câu hỏi, hướng dẫn..." value={q} onChange={e => { setQ(e.target.value); setSub('') }} aria-label="Tìm trong trợ giúp" /><button className="btn btn-pri">Tìm kiếm</button></form>
          {sub && (show.length ? show.map(f => <button key={f[0]} className="mt-2 block w-full rounded-lg px-3 py-2 text-left hover:bg-white/10" onClick={() => { setOpen(FAQ.indexOf(f)); setSub('') }}>{f[0]}</button>) : <p className="muted mt-2 text-[13px]">Không tìm thấy kết quả. Hãy gửi câu hỏi qua “Liên hệ hỗ trợ”.</p>)}</div></section>
        <aside className="card"><h3 className="mb-1 flex items-center gap-2 font-bold"><Zap size={17} className="text-amber-300" />Hỗ trợ nhanh</h3>{[[BookOpen, 'Hướng dẫn sử dụng', () => setGuide(true)], [HelpCircle, 'Câu hỏi thường gặp (FAQ)', () => document.getElementById('faq')?.scrollIntoView({ behavior: 'smooth' })], [Mail, 'Liên hệ hỗ trợ', () => { location.href = 'mailto:conanwriter@gmail.com' }], [Bug, 'Báo lỗi', () => setBug(true)]].map(([I, l, f]) => { const Ic = I as typeof Bug; return <button key={l as string} className="flex w-full items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-white/10" onClick={f as () => void}><Ic size={18} className="text-sky-300" /><span className="flex-1 text-left">{l as string}</span><ChevronRight size={16} className="muted" /></button> })}</aside>
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <section id="faq" className="card"><h3 className="mb-2 font-bold">Câu hỏi thường gặp</h3>{FAQ.map((f, i) => <div key={i} className="border-t" style={{ borderColor: 'var(--line)' }}><button className="flex w-full items-center gap-2 py-2.5 text-left" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}><span className="flex-1">{f[0]}</span><ChevronRight size={16} className={open === i ? 'rotate-90' : ''} /></button>{open === i && <p className="muted pb-3 text-[13.5px]">{f[1]}</p>}</div>)}</section>
        <section className="card"><h3 className="mb-2 font-bold">Hướng dẫn sử dụng</h3><button className="relative block w-full overflow-hidden rounded-xl" onClick={() => setGuide(true)} aria-label="Mở hướng dẫn"><img src="/img/vid.jpg" alt="Hướng dẫn sử dụng Conan Writer" className="w-full" /><span className="absolute inset-0 grid place-items-center"><Play className="rounded-full bg-black/40 p-3" size={52} /></span></button><p className="muted mt-2 text-[13px]">Hướng dẫn từng bước cách sử dụng các tính năng chính.</p></section>
        <section className="card"><h3 className="mb-2 font-bold">Liên hệ hỗ trợ</h3><div className="flex gap-3"><div className="flex-1 space-y-2 text-[13.5px]"><p className="muted">Nếu bạn gặp vấn đề hoặc có góp ý, hãy liên hệ với chúng tôi nhé!</p><a className="btn w-full !justify-start" href="mailto:conanwriter@gmail.com"><Mail size={17} />Email: conanwriter@gmail.com</a><button className="btn w-full !justify-start" onClick={() => setBug(true)}><Bug size={17} />Gửi góp ý / báo lỗi</button></div><img src="/img/mail.jpg" alt="" className="hidden w-28 rounded-xl sm:block" /></div></section>
      </div>
      <section className="card flex flex-wrap items-center gap-6"><div><b>Thông tin phiên bản</b><p className="muted text-[13px]">CONAN WRITER v1.0.0 · Sáng tạo không giới hạn ✨</p></div><span className="ml-auto font-script text-2xl text-neon-300">Viết nên những ước mơ lớn…</span></section>
      {guide && <Modal title="Hướng dẫn sử dụng" onClose={() => setGuide(false)}><ol className="list-decimal space-y-2 pl-5">{GUIDE.map(g => <li key={g}>{g}</li>)}</ol></Modal>}
      {bug && <Modal title="Gửi góp ý / báo lỗi" onClose={() => setBug(false)}><textarea className="inp min-h-[120px]" maxLength={4000} value={msg} onChange={e => setMsg(e.target.value)} placeholder="Mô tả vấn đề hoặc góp ý của bạn..." aria-label="Nội dung" /><div className="mt-3 flex justify-end gap-2"><button className="btn" onClick={() => setBug(false)}>Hủy</button><button className="btn btn-pri" onClick={async () => { if (msg.trim().length < 3) return toast('Hãy nhập nội dung.', 'err'); try { await sendFeedback('bug', msg.trim()); toast('Đã gửi. Cảm ơn bạn!'); setMsg(''); setBug(false) } catch (e) { toast((e as Error).message, 'err') } }}>Gửi</button></div></Modal>}
    </div>
  )
}
