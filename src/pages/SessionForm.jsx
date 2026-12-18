import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api } from '../lib/store'
import { useApp } from '../lib/app'
import { MODES } from '../lib/constants'
import { useMaps } from '../lib/useMaps'
import { PageHeader, Toggle } from '../components/ui'
import { parseVod } from '../lib/utils'

const today = () => new Date().toISOString().slice(0, 10)

export default function SessionForm() {
  const { id } = useParams()
  const nav = useNavigate()
  const { roster, toast } = useApp()
  const { names: mapNames } = useMaps()
  const [s, setS] = useState({ title: '', vod_url: '', map: '', mode: 'BR Quads', played_at: today(), placement: '', player_ids: [], notes: '' })
  const [busy, setBusy] = useState(false)

  useEffect(() => { if (id) api.session(id).then((x) => x && setS({ ...x, placement: x.placement ?? '' })) }, [id])
  const set = (k) => (e) => setS((p) => ({ ...p, [k]: e?.target ? e.target.value : e }))
  const vod = parseVod(s.vod_url)
  const active = roster.filter((r) => r.active || s.player_ids.includes(r.id))

  async function save(e) {
    e.preventDefault(); setBusy(true)
    try {
      const { id: _i, created_at, created_by, ...rest } = { ...s, map: s.map || 'Autre' }
      const newId = await api.saveSession(id ? { ...rest, id } : rest)
      toast(id ? 'Session mise à jour' : 'Session créée — à toi de taguer')
      nav(`/sessions/${newId}`)
    } catch (err) { toast(err.message, 'err'); setBusy(false) }
  }

  return (
    <form onSubmit={save} className="mx-auto max-w-3xl">
      <PageHeader eyebrow={id ? 'Modifier' : 'Nouvelle session'} title={id ? s.title || 'Session' : 'Créer une session VOD'} />
      <div className="card space-y-5 p-5 md:p-6">
        <div>
          <label className="label" htmlFor="t">Titre</label>
          <input id="t" className="input" required value={s.title} onChange={set('title')} placeholder="Ex : Scrim mardi — game 3" />
        </div>
        <div>
          <label className="label" htmlFor="v">Lien VOD (Twitch ou YouTube)</label>
          <input id="v" className="input" value={s.vod_url} onChange={set('vod_url')} placeholder="https://www.twitch.tv/videos/… ou https://youtu.be/…" />
          {s.vod_url && <p className={`mt-1.5 text-xs ${vod ? 'text-good' : 'text-bad'}`}>{vod ? `✓ VOD ${vod.type === 'twitch' ? 'Twitch' : 'YouTube'} détectée` : 'Lien non reconnu : utilise un lien twitch.tv/videos/… ou YouTube.'}</p>}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <span className="label">Carte</span>
            <div className="flex flex-wrap gap-2">{[...new Set([...mapNames, ...(s.map && s.map !== 'Autre' ? [s.map] : []), 'Autre'])].map((m) => <Toggle key={m} on={s.map === m} onClick={() => set('map')(m)}>{m}</Toggle>)}</div>
          </div>
          <div>
            <span className="label">Mode</span>
            <div className="flex flex-wrap gap-2">{MODES.map((m) => <Toggle key={m} on={s.mode === m} onClick={() => set('mode')(m)}>{m}</Toggle>)}</div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label" htmlFor="d">Date</label>
            <input id="d" type="date" className="input" required value={s.played_at} onChange={set('played_at')} />
          </div>
          <div>
            <label className="label" htmlFor="p">Top final</label>
            <input id="p" type="number" min="1" max="150" inputMode="numeric" className="input" value={s.placement} onChange={set('placement')} placeholder="Ex : 3" />
          </div>
        </div>
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="label !mb-0">Joueurs présents</span>
            <span className="text-xs text-zinc-500">{s.player_ids.length} sélectionné(s)</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {active.map((r) => (
              <Toggle key={r.id} on={s.player_ids.includes(r.id)}
                onClick={() => setS((p) => ({ ...p, player_ids: p.player_ids.includes(r.id) ? p.player_ids.filter((x) => x !== r.id) : [...p.player_ids, r.id] }))}>
                {r.name}
              </Toggle>
            ))}
          </div>
        </div>
        <div>
          <label className="label" htmlFor="n">Notes (optionnel)</label>
          <textarea id="n" rows={3} className="input" value={s.notes || ''} onChange={set('notes')} placeholder="Contexte de la game, objectif de la session…" />
        </div>
        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <button type="button" className="btn-ghost" onClick={() => nav(-1)}>Annuler</button>
          <button className="btn-gold" disabled={busy || !s.player_ids.length}>{id ? 'Enregistrer' : 'Créer et taguer'}</button>
        </div>
      </div>
    </form>
  )
}
