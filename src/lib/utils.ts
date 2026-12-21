export const fmtN = (n: number) => n >= 10000 ? (n / 1000).toFixed(n >= 100000 ? 0 : 1).replace('.0', '') + 'K' : n.toLocaleString('vi-VN')
export const fmtDate = (s: string) => new Date(s).toLocaleDateString('vi-VN')
export const fmtDur = (sec: number) => { const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60); return h ? `${h}h ${m}m` : `${m} phút` }
export function rel(s: string) {
  const d = (Date.now() - new Date(s).getTime()) / 1000
  if (d < 60) return 'vừa xong'
  if (d < 3600) return Math.floor(d / 60) + ' phút trước'
  if (d < 86400) return Math.floor(d / 3600) + ' giờ trước'
  if (d < 86400 * 7) return Math.floor(d / 86400) + ' ngày trước'
  if (d < 86400 * 30) return Math.floor(d / 86400 / 7) + ' tuần trước'
  return fmtDate(s)
}
export const countWords = (t: string) => (t.trim().match(/\S+/g) || []).length
export const htmlToText = (h: string) => { const d = document.createElement('div'); d.innerHTML = h; return d.innerText || d.textContent || '' }
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ')
export function download(name: string, data: string, mime: string) {
  const u = URL.createObjectURL(new Blob([data], { type: mime })); const a = document.createElement('a')
  a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 1000)
}
export const safeName = (s: string) => s.replace(/[^\p{L}\p{N} ._-]/gu, '').trim() || 'tac-pham'
