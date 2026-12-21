export function LineChart({ data }: { data: { day: string; words: number }[] }) {
  const W = 640, H = 220, P = 34, max = Math.max(100, ...data.map(d => d.words)); const nice = Math.ceil(max / 100) * 100
  const x = (i: number) => P + (i / Math.max(1, data.length - 1)) * (W - P - 10), y = (v: number) => H - 28 - (v / nice) * (H - 50)
  const pts = data.map((d, i) => `${x(i)},${y(d.words)}`).join(' ')
  const step = Math.max(1, Math.floor(data.length / 6))
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Biểu đồ số từ viết theo ngày">
      <defs><linearGradient id="lg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#7c4dff" stopOpacity=".5" /><stop offset="1" stopColor="#7c4dff" stopOpacity="0" /></linearGradient></defs>
      {[0, .25, .5, .75, 1].map(f => <g key={f}><line x1={P} x2={W - 10} y1={y(nice * f)} y2={y(nice * f)} stroke="currentColor" strokeOpacity=".12" /><text x={P - 6} y={y(nice * f) + 4} textAnchor="end" fontSize="10" fill="currentColor" opacity=".6">{Math.round(nice * f)}</text></g>)}
      <polygon points={`${x(0)},${H - 28} ${pts} ${x(data.length - 1)},${H - 28}`} fill="url(#lg)" />
      <polyline points={pts} fill="none" stroke="#9b7bff" strokeWidth="2.5" strokeLinejoin="round" />
      {data.map((d, i) => <g key={d.day}><circle cx={x(i)} cy={y(d.words)} r={data.length > 40 ? 0 : 3.5} fill="#b79bff"><title>{`${d.day}: ${d.words} từ`}</title></circle>{i % step === 0 && <text x={x(i)} y={H - 10} textAnchor="middle" fontSize="10" fill="currentColor" opacity=".6">{d.day.slice(8)}/{d.day.slice(5, 7)}</text>}</g>)}
    </svg>
  )
}

export function Donut({ parts }: { parts: { label: string; value: number; color: string }[] }) {
  const total = parts.reduce((a, p) => a + p.value, 0); const R = 62, C = 2 * Math.PI * R; let off = 0
  const top = [...parts].sort((a, b) => b.value - a.value)[0]
  return (
    <div className="flex flex-col items-center gap-3">
      <svg viewBox="0 0 160 160" className="h-40 w-40" role="img" aria-label="Biểu đồ thể loại">
        <circle cx="80" cy="80" r={R} fill="none" stroke="currentColor" strokeOpacity=".1" strokeWidth="20" />
        {total > 0 && parts.map(p => { const len = p.value / total * C; const el = <circle key={p.label} cx="80" cy="80" r={R} fill="none" stroke={p.color} strokeWidth="20" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-off} transform="rotate(-90 80 80)" />; off += len; return el })}
        <text x="80" y="82" textAnchor="middle" fontSize="24" fontWeight="700" fill="currentColor">{total && top ? Math.round(top.value / total * 100) + '%' : '—'}</text>
        <text x="80" y="100" textAnchor="middle" fontSize="11" fill="currentColor" opacity=".7">{total && top ? top.label : 'Chưa có dữ liệu'}</text>
      </svg>
      <ul className="w-full space-y-1.5 text-[13px]">{parts.map(p => <li key={p.label} className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full" style={{ background: p.color }} /><span className="flex-1">{p.label}</span><b>{total ? Math.round(p.value / total * 100) : 0}%</b></li>)}</ul>
    </div>
  )
}
