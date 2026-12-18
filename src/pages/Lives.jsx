// Importer la rediff d'un live : le serveur la découpe en games, on choisit celle à analyser.
import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../lib/store'
import { useApp } from '../lib/app'
import { MODES } from '../lib/constants'
import { PageHeader, Empty, Toggle, Section } from '../components/ui'
import { fmtDate, fmtTs, parseVod, cx } from '../lib/utils'

const today = () => new Date().toLocaleDateString('sv-SE')

function GameRow({ live, game, sessions, onCreate }) {
  const { roster } = useApp()
  const existing = sessions.find((s) => s.live_id === live.id && s.vod_start === Math.floor(game.start))
  const [open, setOpen] = useState(false)
  const [players, setPlayers] = useState(live.pov_id ? [live.pov_id] : [])
  const [mode, setMode] = useState('BR Quads')
  const nav = useNavigate()
  return (
    <div className="rounded-xl border border-white/[0.06] bg-ink-900/50 p-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="font-display text-lg font-bold text-gold-light">Game {game.index}</span>
        <span className="num text-sm text-zinc-400">{fmtTs(game.start)} → {fmtTs(game.end)} · {Math.round((game.end - game.start) / 60)} min</span>
        {game.placement && <span className="badge border-gold/40 text-gold-light">Top {game.placement}</span>}
        <span className="ml-auto">
          {existing ? <button className="btn-ghost !py-2 text-xs" onClick={() => nav(`/sessions/${existing.id}`)}>Ouvrir la session</button>
            : <button className="btn-gold !py-2 text-xs" onClick={() => setOpen(!open)}>{open ? 'Fermer' : 'Analyser cette game'}</button>}
        </span>
      </div>
      {open && !existing && (
        <div className="mt-3 space-y-3 border-t border-white/[0.06] pt-3">
          <div>
            <span className="label">Joueurs présents</span>
            <div className="flex flex-wrap gap-2">
              {roster.filter((r) => r.active).map((r) => (
                <Toggle key={r.id} on={players.includes(r.id)} onClick={() => setPlayers(players.includes(r.id) ? players.filter((x) => x !== r.id) : [...players, r.id])}>{r.name}</Toggle>
              ))}
            </div>
          </div>
          <div>
            <span className="label">Mode</span>
            <div className="flex flex-wrap gap-2">{MODES.map((m) => <Toggle key={m} on={mode === m} onClick={() => setMode(m)}>{m}</Toggle>)}</div>
          </div>
          <button className="btn-gold w-full sm:w-auto" disabled={!players.length} onClick={() => onCreate(live, game, players, mode)}>Créer la session et lancer l’analyse</button>
        </div>
      )}
    </div>
  )
}

export default function Lives() {
  const { roster, toast, rosterById } = useApp()
  const nav = useNavigate()
  const [lives, setLives] = useState(null)
  const [sessions, setSessions] = useState([])
  const [form, setForm] = useState({ vod_url: '', pov_id: '', played_at: today() })
  const load = useCallback(() => { api.lives('team').then(setLives).catch((e) => { toast(e.message, 'err'); setLives([]) }); api.sessions().then(setSessions) }, [toast])
  useEffect(() => { load() }, [load])
  const busy = (lives || []).some((l) => ['queued', 'running'].includes(l.status))
  useEffect(() => { if (!busy) return; const t = setInterval(load, 5000); return () => clearInterval(t) }, [busy, load])

  async function submit(e) {
    e.preventDefault()
    try {
      await api.createLive({ kind: 'team', vod_url: form.vod_url.trim(), pov_id: form.pov_id || null, played_at: form.played_at, title: form.pov_id ? `Live de ${rosterById[form.pov_id]?.name}` : null })
      setForm({ ...form, vod_url: '' }); toast('Live envoyé au serveur d’analyse'); load()
    } catch (err) { toast(err.message, 'err') }
  }

  async function createSession(live, game, players, mode) {
    try {
      const id = await api.saveSession({
        title: `${live.title || 'Live'} — Game ${game.index}`, vod_url: live.vod_url, map: 'Autre', mode,
        played_at: live.played_at || today(), placement: game.placement ?? '', player_ids: players, notes: '',
        live_id: live.id, vod_start: Math.floor(game.start), vod_end: Math.ceil(game.end), pov_id: live.pov_id || null,
      })
      await api.requestAnalysis(id)
      toast('Session créée, analyse en cours'); nav(`/sessions/${id}`)
    } catch (e) { toast(e.message, 'err') }
  }

  const vod = parseVod(form.vod_url)
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <PageHeader eyebrow="Analyse automatique" title="Importer un live"
        sub="Colle la rediff d’un live : le serveur la découpe en games. Choisis ensuite la game à analyser." />

      {api.demo ? (
        <Empty title="Serveur d’analyse requis">L’import de lives fonctionne une fois Supabase et le serveur d’analyse installés (voir README). En mode démo, cette page n’est qu’un aperçu.</Empty>
      ) : (
        <form onSubmit={submit} className="card space-y-4 p-5">
          <div>
            <label className="label" htmlFor="lv">Lien de la rediff (Twitch ou YouTube)</label>
            <input id="lv" className="input" required value={form.vod_url} onChange={(e) => setForm({ ...form, vod_url: e.target.value })} placeholder="https://www.twitch.tv/videos/…" />
            {form.vod_url && !vod && <p className="mt-1.5 text-xs text-bad">Lien non reconnu.</p>}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="pov">Live de quel joueur ?</label>
              <select id="pov" className="input" value={form.pov_id} onChange={(e) => setForm({ ...form, pov_id: e.target.value })}>
                <option value="">— Équipe / inconnu —</option>
                {roster.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="pd">Date du live</label>
              <input id="pd" type="date" className="input" value={form.played_at} onChange={(e) => setForm({ ...form, played_at: e.target.value })} />
            </div>
          </div>
          <button className="btn-gold" disabled={!vod}>Découper le live en games</button>
          <p className="text-xs text-zinc-500">Compte environ 5 minutes de traitement par heure de live. Les rediffs Twitch expirent : importe-les rapidement.</p>
        </form>
      )}

      {lives?.length > 0 && (
        <Section title="Lives importés">
          <div className="space-y-4">
            {lives.map((l) => (
              <div key={l.id} className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-zinc-100">{l.title || 'Live'}</span>
                  <span className="text-xs text-zinc-500">{fmtDate(l.played_at)}{l.duration ? ` · ${fmtTs(l.duration)}` : ''}</span>
                  <span className={cx('badge', l.status === 'done' ? 'border-good/40 text-good' : l.status === 'error' ? 'border-bad/40 text-bad' : 'border-gold/40 text-gold-light')}>
                    {l.status === 'done' ? 'Prêt' : l.status === 'error' ? 'Erreur' : l.status === 'running' ? `${l.progress} %` : 'En attente'}
                  </span>
                  <a className="ml-auto text-xs text-zinc-500 hover:text-gold-light" href={l.vod_url} target="_blank" rel="noreferrer">VOD ↗</a>
                </div>
                {l.message && <div className="text-xs text-zinc-500">{l.message}</div>}
                {['queued', 'running'].includes(l.status) && <div className="bar-track h-1.5 overflow-hidden rounded-full bg-white/[0.06]"><div className="h-full bg-gold transition-all" style={{ width: `${l.progress || 3}%` }} /></div>}
                {l.games?.map((g) => <GameRow key={g.index} live={l} game={g} sessions={sessions} onCreate={createSession} />)}
                {l.status === 'done' && !l.games?.length && <p className="text-sm text-zinc-500">Aucune game détectée : vérifie la calibration du serveur (voir README).</p>}
              </div>
            ))}
          </div>
        </Section>
      )}
    </div>
  )
}
