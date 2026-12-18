// Évolution des scores session après session (5 piliers + score global).
import { useCallback, useEffect, useRef, useState } from 'react'
import { PILLARS } from '../lib/constants'
import { fmtDate, pct, cx } from '../lib/utils'

const SERIES = [
  { id: 'global', label: 'Global', color: '#f0d27a', dash: '6 4', width: 2.5 },
  ...PILLARS.map((p) => ({ id: p.id, label: p.label, color: p.color, width: 2 })),
]

function useWidth() {
  const ro = useRef(null)
  const [w, setW] = useState(600)
  const ref = useCallback((node) => {
    ro.current?.disconnect()
    if (!node) return
    ro.current = new ResizeObserver(([e]) => setW(Math.max(260, Math.floor(e.contentRect.width))))
    ro.current.observe(node)
  }, [])
  useEffect(() => () => ro.current?.disconnect(), [])
  return [ref, w]
}

export default function EvolutionChart({ data }) {
  const [ref, W] = useWidth()
  const [hidden, setHidden] = useState(() => new Set())
  const [hover, setHover] = useState(null)
  const [table, setTable] = useState(false)
  const H = 260, m = { t: 16, r: 16, b: 34, l: 40 }
  const iw = W - m.l - m.r, ih = H - m.t - m.b
  const n = data.length
  const x = (i) => m.l + (n <= 1 ? iw / 2 : (i / (n - 1)) * iw)
  const y = (v) => m.t + (1 - v) * ih

  const path = (id) => {
    let d = '', pen = false
    data.forEach((row, i) => {
      const v = row[id]
      if (v == null) { pen = false; return }
      d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`
      pen = true
    })
    return d
  }

  function onMove(e) {
    const r = e.currentTarget.getBoundingClientRect()
    const px = e.clientX - r.left
    const i = n <= 1 ? 0 : Math.round(((px - m.l) / iw) * (n - 1))
    setHover(Math.max(0, Math.min(n - 1, i)))
  }

  if (!n) return <div className="py-10 text-center text-sm text-zinc-500">Pas encore assez de sessions pour tracer une évolution.</div>
  const visible = SERIES.filter((s) => !hidden.has(s.id))
  const step = Math.max(1, Math.ceil(n / Math.floor(iw / 80)))

  return (
    <div>
      <div className="no-print mb-3 flex flex-wrap items-center gap-2">
        {SERIES.map((s) => {
          const off = hidden.has(s.id)
          return (
            <button key={s.id} type="button" aria-pressed={!off}
              onClick={() => setHidden((h) => { const nh = new Set(h); off ? nh.delete(s.id) : nh.add(s.id); return nh })}
              className={cx('flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition', off ? 'border-white/10 text-zinc-600' : 'border-white/15 text-zinc-300')}>
              <svg width="18" height="6" aria-hidden><line x1="0" y1="3" x2="18" y2="3" stroke={off ? '#444' : s.color} strokeWidth="2.5" strokeDasharray={s.dash} /></svg>
              {s.label}
            </button>
          )
        })}
        <button type="button" className="ml-auto text-xs text-zinc-500 underline-offset-2 hover:text-gold-light hover:underline" onClick={() => setTable(!table)}>
          {table ? 'Voir le graphique' : 'Voir en tableau'}
        </button>
      </div>

      {table ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-[11px] uppercase tracking-wider text-zinc-500">
              <th className="py-2 pr-3 font-semibold">Session</th>{SERIES.map((s) => <th key={s.id} className="px-2 py-2 text-right font-semibold">{s.label}</th>)}
            </tr></thead>
            <tbody>
              {data.map((row) => (
                <tr key={row.session.id} className="border-t border-white/[0.06]">
                  <td className="py-2 pr-3"><div className="text-zinc-200">{row.session.title}</div><div className="text-xs text-zinc-500">{fmtDate(row.session.played_at)}</div></td>
                  {SERIES.map((s) => <td key={s.id} className="num px-2 py-2 text-right text-zinc-300">{pct(row[s.id])}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div ref={ref} className="relative">
          <svg width={W} height={H} className="block touch-none select-none" onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHover(null)}
            role="img" aria-label="Évolution des scores par session">
            {[0, 0.25, 0.5, 0.75, 1].map((v) => (
              <g key={v}>
                <line x1={m.l} x2={W - m.r} y1={y(v)} y2={y(v)} stroke="rgba(255,255,255,.06)" />
                <text x={m.l - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill="#71717a">{v * 100}%</text>
              </g>
            ))}
            {data.map((row, i) => i % step === 0 && (
              <text key={row.session.id} x={x(i)} y={H - 10} textAnchor="middle" fontSize="11" fill="#71717a">
                {new Date(row.session.played_at + 'T12:00:00').toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })}
              </text>
            ))}
            {hover != null && <line x1={x(hover)} x2={x(hover)} y1={m.t} y2={m.t + ih} stroke="rgba(240,210,122,.35)" strokeDasharray="3 3" />}
            {visible.map((s) => (
              <g key={s.id}>
                <path d={path(s.id)} fill="none" stroke={s.color} strokeWidth={s.width} strokeDasharray={s.dash} strokeLinejoin="round" strokeLinecap="round" />
                {data.map((row, i) => row[s.id] != null && (
                  <circle key={i} cx={x(i)} cy={y(row[s.id])} r={hover === i ? 5 : 3.5} fill={s.color} stroke="#131316" strokeWidth="2" />
                ))}
              </g>
            ))}
          </svg>
          {hover != null && (
            <div className="pointer-events-none absolute top-2 z-10 w-52 rounded-xl border border-white/10 bg-ink-900/95 p-3 text-xs shadow-2xl backdrop-blur"
              style={{ left: Math.min(Math.max(x(hover) + 12, 0), W - 216) }}>
              <div className="font-semibold text-zinc-100">{data[hover].session.title}</div>
              <div className="mb-2 text-zinc-500">{fmtDate(data[hover].session.played_at)}</div>
              {visible.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-2 py-0.5">
                  <span className="flex items-center gap-1.5 text-zinc-400"><span className="h-2 w-2 rounded-full" style={{ background: s.color }} />{s.label}</span>
                  <span className="num font-semibold text-zinc-100">{pct(data[hover][s.id])}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
