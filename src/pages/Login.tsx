import type React from 'react'
import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useToast } from '../components/ui'

export default function Login() {
  const toast = useToast()
  const [mode, setMode] = useState<'in' | 'up' | 'reset'>('in')
  const [email, setEmail] = useState(''); const [pw, setPw] = useState(''); const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true)
    try {
      if (mode === 'in') { const { error } = await supabase.auth.signInWithPassword({ email, password: pw }); if (error) throw error }
      else if (mode === 'up') {
        if (pw.length < 8) throw new Error('Mật khẩu cần ít nhất 8 ký tự.')
        const { data, error } = await supabase.auth.signUp({ email, password: pw, options: { data: { display_name: name || email.split('@')[0] } } }); if (error) throw error
        if (!data.session) toast('Đã gửi email xác nhận. Hãy mở email để kích hoạt tài khoản.')
      } else { const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: location.origin }); if (error) throw error; toast('Đã gửi liên kết đặt lại mật khẩu.') }
    } catch (err) { toast((err as Error).message, 'err') } finally { setBusy(false) }
  }
  return (
    <div className="grid h-full place-items-center overflow-auto p-4" style={{ background: 'radial-gradient(circle at 70% 10%,#2a1b7a,#060a1f 60%)' }}>
      <form onSubmit={submit} className="card w-full max-w-sm space-y-3">
        <img src="/img/logo.jpg" alt="Conan Writer" className="mx-auto w-48 rounded-lg" style={{ mixBlendMode: 'screen' }} />
        <h1 className="text-center text-lg font-bold">{mode === 'in' ? 'Đăng nhập' : mode === 'up' ? 'Tạo tài khoản' : 'Quên mật khẩu'}</h1>
        {mode === 'up' && <input className="inp" placeholder="Tên hiển thị" value={name} onChange={e => setName(e.target.value)} maxLength={40} aria-label="Tên hiển thị" />}
        <input className="inp" type="email" required placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} aria-label="Email" autoComplete="email" />
        {mode !== 'reset' && <input className="inp" type="password" required placeholder="Mật khẩu" value={pw} onChange={e => setPw(e.target.value)} aria-label="Mật khẩu" autoComplete={mode === 'in' ? 'current-password' : 'new-password'} />}
        <button className="btn btn-pri w-full" disabled={busy}>{busy ? 'Đang xử lý…' : mode === 'in' ? 'Đăng nhập' : mode === 'up' ? 'Đăng ký' : 'Gửi liên kết'}</button>
        <div className="flex justify-between text-[13px] text-sky-300">
          <button type="button" onClick={() => setMode(mode === 'in' ? 'up' : 'in')}>{mode === 'in' ? 'Tạo tài khoản' : 'Đã có tài khoản'}</button>
          {mode === 'in' && <button type="button" onClick={() => setMode('reset')}>Quên mật khẩu?</button>}
        </div>
      </form>
    </div>
  )
}
