// Cartes de référence : image complète de chaque carte + zones nommées (POI).
// L'image sert au serveur d'analyse (position via la minimap) et au scouting.
import { useEffect, useState } from 'react'
import { api } from '../lib/store'
import { useApp } from '../lib/app'
import { PLAY_MAPS } from '../lib/constants'
import { PageHeader, Toggle } from '../components/ui'
import MapView from '../components/MapView'

export default function Cartes() {
  const { toast, ask } = useApp()
  const [maps, setMaps] = useState([])
  const [name, setName] = useState(PLAY_MAPS[0])
  const [corner, setCorner] = useState(null) // premier coin du rectangle en cours
  const [draft, setDraft] = useState(null) // {x,y,w,h} en attente d'un nom
  const [label, setLabel] = useState('')
  const [busy, setBusy] = useState(false)
  const load = () => api.maps().then(setMaps).catch((e) => toast(e.message, 'err'))
  useEffect(() => { load() }, [])
  const map = maps.find((m) => m.name === name) || { name, pois: [] }
  const pois = map.pois || []

  async function upload(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setBusy(true)
    try { await api.saveMap(name, { file }); toast('Image enregistrée'); load() }
    catch (err) { toast(err.message, 'err') }
    setBusy(false); e.target.value = ''
  }
  function pick(x, y) {
    if (draft) return
    if (!corner) { setCorner([x, y]); return }
    const r = { x: Math.min(corner[0], x), y: Math.min(corner[1], y), w: Math.abs(x - corner[0]), h: Math.abs(y - corner[1]) }
    setCorner(null)
    if (r.w > 0.004 && r.h > 0.004) { setDraft(r); setLabel('') }
  }
  async function savePois(next) {
    await api.saveMap(name, { pois: next }); load()
  }
  async function addPoi(e) {
    e.preventDefault()
    if (!label.trim()) return
    await savePois([...pois, { name: label.trim(), ...Object.fromEntries(Object.entries(draft).map(([k, v]) => [k, +v.toFixed(4)])) }])
    setDraft(null); toast(`Zone « ${label.trim()} » ajoutée`)
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <PageHeader eyebrow="Administration" title="Cartes et zones"
        sub="Une image par carte, puis les zones (POI) : Control Center, Zoo, etc. Les pourcentages du scouting se calculent avec ces zones." />
      <div className="flex flex-wrap gap-2">
        {PLAY_MAPS.map((m) => <Toggle key={m} on={name === m} onClick={() => { setName(m); setCorner(null); setDraft(null) }}>{m}{maps.find((x) => x.name === m)?.image_url ? ' ✓' : ''}</Toggle>)}
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="card p-4">
          {map.image_url ? (
            <>
              <MapView imageUrl={map.image_url} onPick={pick}>
                {({ P, r }) => (
                  <g>
                    {[...pois, ...(draft ? [{ ...draft, name: label || 'Nouvelle zone', draft: true }] : [])].map((z, i) => {
                      const [x, y] = P(z.x, z.y); const [x2, y2] = P(z.x + z.w, z.y + z.h)
                      return (
                        <g key={i}>
                          <rect x={x} y={y} width={x2 - x} height={y2 - y} fill={z.draft ? 'rgba(155,107,255,.18)' : 'rgba(212,175,55,.08)'} stroke={z.draft ? '#9b6bff' : '#f0d27a'} strokeWidth={r(1.5)} />
                          <text x={x + r(4)} y={y + r(13)} fontSize={r(11)} fill="#f5f5f7" style={{ paintOrder: 'stroke' }} stroke="#0b0b0d" strokeWidth={r(3)}>{z.name}</text>
                        </g>
                      )
                    })}
                    {corner && (() => { const [x, y] = P(...corner); return <circle cx={x} cy={y} r={r(5)} fill="#9b6bff" stroke="#fff" strokeWidth={r(1.5)} /> })()}
                  </g>
                )}
              </MapView>
              <p className="mt-3 text-xs text-zinc-400">{corner ? 'Clique sur le coin opposé de la zone.' : 'Pour ajouter une zone : clique sur un coin, puis sur le coin opposé.'}</p>
              {draft && (
                <form onSubmit={addPoi} className="mt-3 flex flex-wrap gap-2">
                  <input className="input flex-1" autoFocus placeholder="Nom de la zone (ex : Control Center)" value={label} onChange={(e) => setLabel(e.target.value)} aria-label="Nom de la zone" />
                  <button className="btn-gold" disabled={!label.trim()}>Ajouter</button>
                  <button type="button" className="btn-ghost" onClick={() => setDraft(null)}>Annuler</button>
                </form>
              )}
            </>
          ) : (
            <div className="grid aspect-square place-items-center rounded-xl border border-dashed border-white/10 p-6 text-center text-sm text-zinc-500">
              Aucune image pour {name}.
            </div>
          )}
        </div>

        <div className="space-y-5">
          <div className="card p-5">
            <div className="eyebrow mb-2">Image de la carte</div>
            <p className="mb-3 text-sm text-zinc-400">Fais une capture de la <b className="text-zinc-200">carte tactique en jeu</b> (carte complète, sans zoom), en bonne qualité. Plus elle ressemble à la minimap, mieux le tracé des déplacements fonctionne.</p>
            <label className="btn-gold cursor-pointer">
              {busy ? 'Envoi…' : map.image_url ? 'Remplacer l’image' : 'Choisir une image'}
              <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={upload} disabled={busy} />
            </label>
          </div>
          <div className="card p-5">
            <div className="eyebrow mb-3">Zones ({pois.length})</div>
            {!pois.length ? <p className="text-sm text-zinc-500">Aucune zone.</p> : (
              <ul className="divide-y divide-white/[0.06]">
                {pois.map((z, i) => (
                  <li key={i} className="flex items-center gap-2 py-2">
                    <span className="flex-1 text-sm text-zinc-200">{z.name}</span>
                    <button className="text-xs text-zinc-500 hover:text-bad" onClick={async () => { if (await ask(`Supprimer la zone « ${z.name} » ?`)) savePois(pois.filter((_, j) => j !== i)) }}>Supprimer</button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
