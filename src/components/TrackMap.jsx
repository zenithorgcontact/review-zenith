// Déplacements d'une game : trajet complet, atterrissage, fights, morts. Clic = saute dans la VOD.
import { useEffect, useMemo, useState } from 'react'
import MapView, { bbox, positionAt } from './MapView'
import { api } from '../lib/store'
import { fmtTs } from '../lib/utils'

const COLORS = { start: '#9b6bff', end: '#f0d27a', fight: '#d4af37', death: '#e5484d', gas: '#5aa0ff', other: '#a1a1aa' }

export default function TrackMap({ session, tags, onSeek }) {
  const track = session.track
  const [maps, setMaps] = useState([])
  const [hover, setHover] = useState(null)
  useEffect(() => { api.maps().then(setMaps).catch(() => {}) }, [])
  const map = maps.find((m) => m.name === track?.map)
  const pts = track?.points || []

  const markers = useMemo(() => tags
    .filter((t) => t.source === 'auto' || t.category === 'fight')
    .map((t) => {
      const p = positionAt(pts, t.ts + 6)
      if (!p) return null
      const kind = t.auto_event === 'death' ? 'death' : t.category === 'fight' ? 'fight' : t.category === 'gaz' ? 'gas' : 'other'
      return { t, x: p[0], y: p[1], kind }
    }).filter(Boolean), [tags, pts])

  if (!track) return null
  return (
    <section className="card p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold uppercase tracking-[0.14em] text-zinc-300">Déplacements · {track.map}</h2>
        {session.poster_url && <a className="btn-ghost !py-2 text-xs" href={session.poster_url} target="_blank" rel="noreferrer">Affiche de la game ↗</a>}
      </div>
      {!map?.image_url ? (
        <p className="text-sm text-zinc-500">Ajoute l’image de {track.map} dans la page Cartes pour afficher le tracé.</p>
      ) : (
        <div className="relative">
          <MapView imageUrl={map.image_url} focus={bbox(pts)}>
            {({ P, r }) => {
              const line = pts.map((p) => P(p[1], p[2]).join(',')).join(' ')
              const n = pts.length
              return (
                <g>
                  <defs>
                    <linearGradient id="trk" gradientUnits="userSpaceOnUse"
                      x1={P(pts[0][1], pts[0][2])[0]} y1={P(pts[0][1], pts[0][2])[1]}
                      x2={P(pts[n - 1][1], pts[n - 1][2])[0]} y2={P(pts[n - 1][1], pts[n - 1][2])[1]}>
                      <stop offset="0" stopColor={COLORS.start} /><stop offset="1" stopColor={COLORS.end} />
                    </linearGradient>
                  </defs>
                  <polyline points={line} fill="none" stroke="rgba(240,210,122,.25)" strokeWidth={r(9)} strokeLinejoin="round" strokeLinecap="round" />
                  <polyline points={line} fill="none" stroke="url(#trk)" strokeWidth={r(3.5)} strokeLinejoin="round" strokeLinecap="round" />
                  {track.landing && (() => {
                    const [x, y] = P(track.landing.x, track.landing.y)
                    return <circle cx={x} cy={y} r={r(8)} fill={COLORS.start} stroke="#0b0b0d" strokeWidth={r(2)} style={{ cursor: 'pointer' }}
                      onClick={() => onSeek(track.landing.t)} onMouseEnter={() => setHover({ x: track.landing.x, y: track.landing.y, label: `Atterrissage · ${fmtTs(track.landing.t)}` })} onMouseLeave={() => setHover(null)} />
                  })()}
                  {(() => { const [x, y] = P(pts[n - 1][1], pts[n - 1][2]); return <rect x={x - r(6)} y={y - r(6)} width={r(12)} height={r(12)} fill={COLORS.end} stroke="#0b0b0d" strokeWidth={r(2)} /> })()}
                  {markers.map((m) => {
                    const [x, y] = P(m.x, m.y)
                    const label = `${fmtTs(m.t.ts)} · ${m.t.note || m.kind}`
                    const ev = { onClick: () => onSeek(m.t.ts), onMouseEnter: () => setHover({ x: m.x, y: m.y, label }), onMouseLeave: () => setHover(null), style: { cursor: 'pointer' } }
                    if (m.kind === 'death') {
                      const s = r(7)
                      return <g key={m.t.id} {...ev}><circle cx={x} cy={y} r={r(12)} fill="transparent" /><path d={`M${x - s},${y - s}L${x + s},${y + s}M${x - s},${y + s}L${x + s},${y - s}`} stroke={COLORS.death} strokeWidth={r(3.5)} strokeLinecap="round" /></g>
                    }
                    return <circle key={m.t.id} cx={x} cy={y} r={r(m.kind === 'fight' ? 7 : 5)} fill={COLORS[m.kind]} stroke="#0b0b0d" strokeWidth={r(2)} {...ev} />
                  })}
                </g>
              )
            }}
          </MapView>
          {hover && <div className="pointer-events-none absolute left-2 top-2 max-w-[80%] rounded-lg border border-white/10 bg-ink-900/95 px-3 py-2 text-xs text-zinc-200 shadow-xl">{hover.label}</div>}
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-zinc-400">
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full" style={{ background: COLORS.start }} />Atterrissage</span>
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full" style={{ background: COLORS.fight }} />Fight</span>
        <span className="flex items-center gap-1.5"><b className="text-[13px] leading-none" style={{ color: COLORS.death }}>✕</b>Mort</span>
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full" style={{ background: COLORS.gas }} />Gaz</span>
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5" style={{ background: COLORS.end }} />Fin</span>
        <span className="ml-auto text-zinc-500">Clique sur un point pour revoir le moment.</span>
      </div>
    </section>
  )
}
