import { coverUrl } from './api'
import { TYPE_LABEL, STATUS_LABEL, type Doc } from './types'
import { countWords, htmlToText } from './utils'

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string))

async function toDataUrl(url: string): Promise<string> {
  const r = await fetch(url); if (!r.ok) throw new Error('fetch')
  const b = await r.blob()
  return await new Promise<string>((res, rej) => { const f = new FileReader(); f.onload = () => res(String(f.result)); f.onerror = () => rej(f.error); f.readAsDataURL(b) })
}

/** Xuất PDF: mở trang in riêng (bìa + trang tựa + mục lục + nội dung có số trang) rồi gọi hộp thoại in của trình duyệt → "Lưu dưới dạng PDF". */
export async function exportPdf(doc: Doc, html: string, author: string) {
  // Phải mở cửa sổ ngay trong lúc bấm nút, trước mọi thao tác chờ, nếu không trình duyệt sẽ chặn pop-up.
  const w = window.open('', '_blank')
  if (!w) throw new Error('Trình duyệt đang chặn cửa sổ mới. Hãy cho phép pop-up cho trang này rồi thử lại.')
  w.document.write('<!doctype html><meta charset="utf-8"><title>Đang tạo PDF…</title><body style="font:16px sans-serif;padding:32px">Đang tạo PDF, vui lòng chờ…</body>')

  let cover = ''
  try { cover = await toDataUrl(await coverUrl(doc.cover_key)) } catch { /* không có ảnh bìa → dùng nền màu */ }

  // Đổi ảnh trong bài sang dạng nhúng để chắc chắn hiện trong PDF
  const dom = new DOMParser().parseFromString(`<div id="r">${html}</div>`, 'text/html')
  const root = dom.getElementById('r') as HTMLElement
  await Promise.all(Array.from(root.querySelectorAll('img')).map(async img => {
    try { const src = img.getAttribute('src') || ''; if (src && !src.startsWith('data:')) img.setAttribute('src', await toDataUrl(src)) } catch { /* giữ nguyên */ }
  }))

  // Mục lục từ các tiêu đề H1/H2
  const heads = Array.from(root.querySelectorAll('h1,h2')).filter(h => (h.textContent || '').trim())
  heads.forEach((h, i) => h.setAttribute('id', `m${i}`))
  const toc = heads.length >= 3
    ? `<section class="toc"><h2 class="toc-t">Mục lục</h2><ol>${heads.map(h => `<li class="${h.tagName === 'H2' ? 'l2' : 'l1'}">${esc((h.textContent || '').trim())}</li>`).join('')}</ol></section>`
    : ''

  const words = countWords(htmlToText(html))
  const date = new Date().toLocaleDateString('vi-VN')
  const tags = (doc.tags || []).map(t => `<span>${esc(t)}</span>`).join('')
  const title = esc(doc.title)

  const page = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>${title}</title>
<style>
@page { size: A4; margin: 24mm 22mm 26mm; @bottom-center { content: counter(page); font: 10pt Georgia, serif; color: #777 } }
@page cover { margin: 0; @bottom-center { content: none } }
@page front { @bottom-center { content: none } }
*{box-sizing:border-box}
html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;font:12pt/1.8 Georgia,"Times New Roman",serif;color:#1d1d26;background:#eee}
.bar{position:sticky;top:0;z-index:9;display:flex;gap:12px;align-items:center;justify-content:center;padding:10px;background:#1b2159;color:#fff;font:14px system-ui,sans-serif}
.bar button{border:0;border-radius:8px;padding:8px 16px;background:#6c63ff;color:#fff;font-weight:600;cursor:pointer}
.bar small{opacity:.85}
.cover{page:cover;position:relative;width:210mm;height:296mm;margin:0 auto 12px;overflow:hidden;background:linear-gradient(160deg,#1b2159,#3b2a8f 60%,#0c1030);color:#fff;page-break-after:always;break-after:page}
.cover img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.cover .shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(6,9,36,.25) 0%,rgba(6,9,36,.15) 35%,rgba(6,9,36,.88) 100%)}
.cover .in{position:absolute;left:20mm;right:20mm;bottom:34mm}
.cover .kind{letter-spacing:.35em;text-transform:uppercase;font:600 10.5pt system-ui,sans-serif;opacity:.9;margin-bottom:8mm}
.cover h1{margin:0;font-size:40pt;line-height:1.12;font-weight:700;text-shadow:0 4px 24px rgba(0,0,0,.6)}
.cover .rule{width:36mm;height:1.2mm;background:#ffd36a;margin:9mm 0}
.cover .by{font-size:15pt;font-style:italic;opacity:.95}
.front{page:front;width:210mm;min-height:297mm;margin:0 auto 12px;padding:70mm 30mm 0;text-align:center;background:#fff;page-break-after:always;break-after:page}
.front .kind{letter-spacing:.3em;text-transform:uppercase;font:600 9.5pt system-ui,sans-serif;color:#7a7a90}
.front h1{font-size:30pt;margin:10mm 0 4mm;line-height:1.2}
.front .by{font-style:italic;font-size:14pt;color:#444}
.front .rule{width:24mm;height:.8mm;background:#6c63ff;margin:12mm auto}
.front p{font-size:11.5pt;color:#444;max-width:120mm;margin:0 auto 8mm}
.front .meta{font:10pt system-ui,sans-serif;color:#7a7a90}
.front .tags span{display:inline-block;margin:2px 3px;padding:2px 10px;border:1px solid #c9c9e6;border-radius:99px;font:9pt system-ui,sans-serif;color:#555}
.toc{width:210mm;margin:0 auto 12px;padding:0 0;background:#fff;page-break-after:always;break-after:page}
.toc-t{font-size:22pt;margin:0 0 8mm;text-align:center}
.toc ol{list-style:none;margin:0;padding:0}
.toc li{padding:2mm 0;border-bottom:1px dotted #bbb}
.toc li.l1{font-weight:700}.toc li.l2{padding-left:8mm;font-size:11pt}
.body{width:210mm;margin:0 auto;padding:0;background:#fff;text-align:justify;hyphens:auto}
.body p{margin:0 0 3.2mm;text-indent:8mm;orphans:3;widows:3}
.body h1,.body h2,.body h3{text-align:left;text-indent:0;line-height:1.3;break-after:avoid;page-break-after:avoid}
.body h1{font-size:22pt;margin:0 0 8mm;padding-top:6mm;break-before:page;page-break-before:always}
.body h1:first-child{break-before:auto;page-break-before:auto}
.body h2{font-size:16pt;margin:9mm 0 4mm}.body h3{font-size:13pt;margin:6mm 0 3mm}
.body blockquote{margin:5mm 8mm;padding-left:5mm;border-left:1mm solid #6c63ff;font-style:italic;color:#444}
.body img{display:block;max-width:100%;max-height:200mm;margin:5mm auto;break-inside:avoid}
.body ul,.body ol{margin:0 0 4mm 8mm}.body li p{text-indent:0}
.body hr{border:0;text-align:center;margin:6mm 0}.body hr:after{content:"* * *";letter-spacing:.5em;color:#888}
.body a{color:#3b3bb0;text-decoration:none}
.body pre,.body code{font:10pt/1.5 ui-monospace,Consolas,monospace;background:#f3f3f8}.body pre{padding:3mm;white-space:pre-wrap}
.end{margin-top:14mm;text-align:center;color:#888;font:10pt system-ui,sans-serif}
@media print{body{background:#fff}.bar{display:none}.cover,.front,.toc{margin:0}.cover{width:auto;height:auto;min-height:0}.body,.toc,.front{width:auto}}
@media print{.cover{width:210mm;height:296mm}}
</style></head><body>
<div class="bar"><button onclick="print()">In / Lưu thành PDF</button><small>Ở hộp thoại in: chọn <b>Lưu dưới dạng PDF</b>, khổ <b>A4</b>, lề <b>Mặc định</b>, bật <b>Đồ họa nền</b>.</small></div>
<section class="cover">${cover ? `<img src="${cover}" alt="">` : ''}<div class="shade"></div><div class="in"><div class="kind">${esc(TYPE_LABEL[doc.type])}</div><h1>${title}</h1><div class="rule"></div>${author ? `<div class="by">${esc(author)}</div>` : ''}</div></section>
<section class="front"><div class="kind">${esc(TYPE_LABEL[doc.type])}</div><h1>${title}</h1>${author ? `<div class="by">${esc(author)}</div>` : ''}<div class="rule"></div>${doc.description ? `<p>${esc(doc.description)}</p>` : ''}<div class="tags">${tags}</div><div class="meta">${words.toLocaleString('vi-VN')} từ · ${esc(STATUS_LABEL[doc.status])} · ${date}</div></section>
${toc}
<main class="body">${root.innerHTML}<div class="end">— Hết —</div></main>
</body></html>`

  w.document.open(); w.document.write(page); w.document.close()
  const imgs = Array.from(w.document.images)
  await Promise.all(imgs.map(i => i.complete ? Promise.resolve() : new Promise<void>(r => { i.onload = () => r(); i.onerror = () => r() })))
  setTimeout(() => { try { w.focus(); w.print() } catch { /* người dùng bấm nút trên thanh phía trên */ } }, 400)
}
