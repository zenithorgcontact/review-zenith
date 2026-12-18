// Scouting : où droppent les joueurs pros, par carte et par mode, en % par zone.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/store'
import { useApp } from '../lib/app'
import { SCOUT_MODES, SERIES } from '../lib/constants'
import { PageHeader, Toggle, Section, Empty } from '../components/ui'
import MapView, { poiAt } from '../components/MapView'
import { fmtDate, cx } from '../lib/utils'

const today = () => new Date().toLocaleDateString('sv-SE')
const pctOf = (n, d) => (d ? Math.round((n / d) * 100) : 0)

function ScoutLiveForm({ onDone }) {
  const { toast } = useApp()
  const [f, setF] = useState({ pro_name: '', vod_url: '', mode: 'BR', played_at: today() })
  async function submit(e) {
    e.preventDefault()
    try {
      await api.createLive({ kind: 'scout', vod_url: f.vod_url.trim(), pro_name: f.pro_name.trim(), mode: f.mode, played_at: f.played_at, title: `Scouting ${f.pro_name.trim()}` })
      setF({ ...f, vod_url: '' }); toast('Live envoyé : les spots de drop arriveront automatiquement'); onDone()
    } catch (err) { toast(err.message, 'err') }
  }
  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
      <input className="input" required placeholder="Joueur pro (ex : NKO)" value={f.pro_name} onChange={(e) => setF({ ...f, pro_name: e.target.value })} aria-label="Joueur pro" />
      <input className="input" required placeholder="Lien de la rediff Twitch / YouTube" value={f.vod_url} onChange={(e) => setF({ ...f, vod_url: e.target.value })} aria-label="Lien de la rediff" />
      <div className="flex gap-2">{SCOUT_MODES.map((m) => <Toggle key={m} on={f.mode === m} onClick={() => setF({ ...f, mode: m })}>{m}</Toggle>)}</div>
      <input type="date" className="input" value={f.played_at} onChange={(e) => setF({ ...f, played_at: e.target.value })} aria-label="Date" />
      <button className="btn-gold sm:col-span-2">Analyser les drops de ce live</button>
    </form>
  )
}

export default function Scouting() {
  const { isCoach, toast, ask } = useApp()
  const [maps, setMaps] = useState([])
  const [mapName, setMapName] = useState('')
  const [mode, setMode] = useState('BR')
  const [drops, setDrops] = useState([])
  const [pro, setPro] = useState('') // filtre
  const [lives, setLives] = useState([])
  const [manual, setManual] = useState(null) // { pro_name, event } quand la saisie au clic est active
  const [hover, setHover] = useState(null)

  useEffect(() => { api.maps().then((m) => { setMaps(m); setMapName((cur) => cur || m[0]?.name || '') }).catch(() => {}) }, [])
  const loadDrops = useCallback(() => api.drops(mapName, mode).then(setDrops).catch(() => setDrops([])), [mapName, mode])
  useEffect(() => { loadDrops() }, [loadDrops])
  const loadLives = useCallback(() => { if (isCoach && !api.demo) api.lives('scout').then(setLives).catch(() => {}) }, [isCoach])
  useEffect(() => { loadLives() }, [loadLives])
  const busy = lives.some((l) => ['queued', 'running'].includes(l.status))
  useEffect(() => { if (!busy) return; const t = setInterval(() => { loadLives(); loadDrops() }, 6000); return () => clearInterval(t) }, [busy, loadLives, loadDrops])

  const map = maps.find((m) => m.name === mapName)
  const pois = map?.pois || []
  const pros = useMemo(() => [...new Set(drops.map((d) => d.pro_name))].sort((a, b) => a.localeCompare(b)), [drops])
  const color = (name) => { const i = pros.indexOf(name); return i >= 0 && i < SERIES.length ? SERIES[i] : '#a1a1aa' }
  const shown = pro ? drops.filter((d) => d.pro_name === pro) : drops

  // % par zone
  const byPoi = useMemo(() => {
    const c = {}
    shown.forEach((d) => { const z = poiAt(pois, d.x, d.y) || 'Hors zone'; c[z] = (c[z] || 0) + 1 })
    return Object.entries(c).sort((a, b) => b[1] - a[1])
  }, [shown, pois])
  // Spot favori de chaque pro
  const perPro = useMemo(() => pros.map((name) => {
    const ds = drops.filter((d) => d.pro_name === name)
    const c = {}
    ds.forEach((d) => { const z = poiAt(pois, d.x, d.y) || 'Hors zone'; c[z] = (c[z] || 0) + 1 })
    const top = Object.entries(c).sort((a, b) => b[1] - a[1])
    return { name, total: ds.length, top }
  }).sort((a, b) => b.total - a.total), [pros, drops, pois])

  async function pick(x, y) {
    if (!manual?.pro_name?.trim()) return
    await api.addDrop({ pro_name: manual.pro_name.trim(), map: mapName, mode, x, y, event: manual.event || null })
    toast(`Drop de ${manual.pro_name} ajouté${poiAt(pois, x, y) ? ` (${poiAt(pois, x, y)})` : ''}`); loadDrops()
  }
  async function removeDrop(d) {
    if (!isCoach || manual) return
    if (await ask(`Supprimer ce drop de ${d.pro_name} ?`)) { await api.deleteDrop(d.id); loadDrops() }
  }

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Scouting" title="Spots de drop des pros"
        sub="Où atterrissent les gros joueurs, par carte et par mode. Prépare tes tournois en sachant qui va où."
        actions={isCoach && <Link to="/cartes" className="btn-ghost">Gérer les cartes et zones</Link>} />

      <div className="flex flex-wrap items-center gap-2">
        {maps.map((m) => <Toggle key={m.name} on={mapName === m.name} onClick={() => setMapName(m.name)}>{m.name}</Toggle>)}
        <span className="mx-1 h-6 w-px bg-white/10" />
        {SCOUT_MODES.map((m) => <Toggle key={m} on={mode === m} onClick={() => setMode(m)}>{m}</Toggle>)}
      </div>

      {!map?.image_url ? (
        <Empty title={`Pas encore d’image pour ${mapName}`}>
          {isCoach ? <>Ajoute une capture de la carte complète dans <Link to="/cartes" className="text-gold-light underline">Cartes</Link>, puis dessine les zones (POI).</> : 'Le coach doit d’abord ajouter la carte.'}
        </Empty>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <div className="card p-4">
            <div className="-mx-1 mb-3 flex gap-2 overflow-x-auto px-1 pb-1 scrollbar-none">
              <Toggle on={!pro} onClick={() => setPro('')}>Tous ({drops.length})</Toggle>
              {pros.map((p) => (
                <Toggle key={p} on={pro === p} onClick={() => setPro(pro === p ? '' : p)}>
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: color(p) }} />{p}
                </Toggle>
              ))}
            </div>
            <div className="relative">
              <MapView imageUrl={map.image_url} onPick={manual ? pick : null}>
                {({ P, r }) => (
                  <g>
                    {pois.map((z) => {
                      const [x, y] = P(z.x, z.y); const [x2, y2] = P(z.x + z.w, z.y + z.h)
                      return (
                        <g key={z.name}>
                          <rect x={x} y={y} width={x2 - x} height={y2 - y} fill="rgba(212,175,55,.06)" stroke="rgba(240,210,122,.45)" strokeWidth={r(1.2)} strokeDasharray={`${r(4)} ${r(3)}`} />
                          <text x={x + r(4)} y={y + r(13)} fontSize={r(11)} fill="#f0d27a" style={{ paintOrder: 'stroke' }} stroke="#0b0b0d" strokeWidth={r(3)}>{z.name}</text>
                        </g>
                      )
                    })}
                    {shown.map((d) => {
                      const [x, y] = P(d.x, d.y)
                      return <circle key={d.id} cx={x} cy={y} r={r(6)} fill={color(d.pro_name)} fillOpacity=".9" stroke="#0b0b0d" strokeWidth={r(1.5)}
                        style={{ cursor: isCoach && !manual ? 'pointer' : 'default' }}
                        onMouseEnter={() => setHover(`${d.pro_name} · ${poiAt(pois, d.x, d.y) || 'hors zone'} · ${fmtDate(d.played_at)}${d.event ? ` · ${d.event}` : ''}`)}
                        onMouseLeave={() => setHover(null)} onClick={(e) => { e.stopPropagation(); removeDrop(d) }} />
                    })}
                  </g>
                )}
              </MapView>
              {hover && <div className="pointer-events-none absolute left-2 top-2 rounded-lg border border-white/10 bg-ink-900/95 px-3 py-2 text-xs text-zinc-200 shadow-xl">{hover}</div>}
            </div>
            {isCoach && (
              <div className="mt-3 rounded-xl border border-white/[0.06] bg-ink-900/50 p-3">
                {manual ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <input className="input !w-40" placeholder="Joueur pro" value={manual.pro_name} onChange={(e) => setManual({ ...manual, pro_name: e.target.value })} aria-label="Joueur pro" list="pros" />
                    <datalist id="pros">{pros.map((p) => <option key={p} value={p} />)}</datalist>
                    <input className="input !w-44" placeholder="Événement (optionnel)" value={manual.event} onChange={(e) => setManual({ ...manual, event: e.target.value })} aria-label="Événement" />
                    <span className="text-xs text-zinc-400">Clique sur la carte pour ajouter un drop.</span>
                    <button className="btn-ghost ml-auto !py-2 text-xs" onClick={() => setManual(null)}>Terminer</button>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-400">
                    <button className="btn-ghost !py-2 text-xs" onClick={() => setManual({ pro_name: pro || '', event: '' })}>+ Saisir des drops à la main</button>
                    <span>Utile en tournoi ou quand l’analyse auto rate un drop. Clic sur un point = supprimer.</span>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="space-y-5">
            <Section title={pro ? `Zones de ${pro}` : 'Zones les plus jouées'}>
              {!shown.length ? <p className="text-sm text-zinc-500">Aucun drop enregistré sur {mapName} en {mode}.</p> : (
                <ul className="space-y-3">
                  {byPoi.map(([zone, n]) => (
                    <li key={zone}>
                      <div className="mb-1 flex justify-between text-sm"><span className={cx(zone === 'Hors zone' ? 'text-zinc-500' : 'text-zinc-200')}>{zone}</span><span className="num text-zinc-400"><b className="text-zinc-100">{pctOf(n, shown.length)} %</b> · {n}</span></div>
                      <div className="bar-track h-1.5 overflow-hidden rounded-full bg-white/[0.06]"><div className="h-full rounded-full bg-gold" style={{ width: `${pctOf(n, shown.length)}%` }} /></div>
                    </li>
                  ))}
                </ul>
              )}
              {!pois.length && shown.length > 0 && <p className="mt-3 text-xs text-zinc-500">Dessine les zones de la carte dans « Cartes » pour obtenir les pourcentages par POI.</p>}
            </Section>
            <Section title="Spot favori par joueur">
              {!perPro.length ? <p className="text-sm text-zinc-500">Aucun joueur pour l’instant.</p> : (
                <div className="divide-y divide-white/[0.06]">
                  {perPro.map((p) => (
                    <button key={p.name} className="flex w-full items-center gap-3 py-2.5 text-left hover:bg-white/[0.02]" onClick={() => setPro(pro === p.name ? '' : p.name)}>
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: color(p.name) }} />
                      <span className="w-24 truncate font-semibold text-zinc-100">{p.name}</span>
                      <span className="min-w-0 flex-1 truncate text-sm text-zinc-300">{p.top[0][0]} <b className="text-gold-light">{pctOf(p.top[0][1], p.total)} %</b>{p.top[1] && <span className="text-zinc-500"> · puis {p.top[1][0]} {pctOf(p.top[1][1], p.total)} %</span>}</span>
                      <span className="num shrink-0 text-xs text-zinc-500">{p.total} game{p.total > 1 ? 's' : ''}</span>
                    </button>
                  ))}
                </div>
              )}
            </Section>
          </div>
        </div>
      )}

      {isCoach && (
        <Section title="Analyser le live d’un pro">
          {api.demo ? <p className="text-sm text-zinc-500">Nécessite Supabase et le serveur d’analyse. En démo, utilise la saisie à la main.</p> : (
            <>
              <ScoutLiveForm onDone={loadLives} />
              {lives.length > 0 && (
                <div className="mt-4 space-y-2">
                  {lives.slice(0, 12).map((l) => (
                    <div key={l.id} className="flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-2 text-sm">
                      <span className="font-semibold text-zinc-200">{l.pro_name}</span>
                      <span className="text-xs text-zinc-500">{fmtDate(l.played_at)} · {l.mode}</span>
                      <span className="text-xs text-zinc-400">{l.message || (l.status === 'queued' ? 'En attente…' : '')}</span>
                      {['queued', 'running'].includes(l.status) && <span className="badge border-gold/40 text-gold-light">{l.progress} %</span>}
                      {l.status === 'error' && <span className="badge border-bad/40 text-bad">Erreur</span>}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </Section>
      )}
    </div>
  )
}
