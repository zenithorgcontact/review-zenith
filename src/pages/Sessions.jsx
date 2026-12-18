import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/store'
import { useApp } from '../lib/app'
import { MODES } from '../lib/constants'
import { PageHeader, Empty } from '../components/ui'
import { fmtDate, parseVod } from '../lib/utils'

export default function Sessions() {
  const { isCoach, rosterById } = useApp()
  const [sessions, setSessions] = useState(null)
  const [tags, setTags] = useState([])
  const [q, setQ] = useState('')
  const [map, setMap] = useState('')
  const [mode, setMode] = useState('')

  useEffect(() => {
    api.sessions().then(setSessions).catch(() => setSessions([]))
    api.allTags().then(setTags).catch(() => {})
  }, [])

  const counts = useMemo(() => {
    const c = {}
    tags.forEach((t) => { c[t.session_id] ||= { error: 0, good: 0, key: 0, todo: 0 }; c[t.session_id][t.verdict]++ })
    return c
  }, [tags])

  const list = (sessions || []).filter((s) =>
    (!q || s.title.toLowerCase().includes(q.toLowerCase())) && (!map || s.map === map) && (!mode || s.mode === mode))

  return (
    <>
      <PageHeader eyebrow="Sessions VOD" title={isCoach ? 'Salle de review' : 'Mes sessions'}
        sub={isCoach ? 'Toutes les games analysées par le staff.' : 'Les sessions où tu apparais.'}
        actions={isCoach && <><Link to="/lives" className="btn-ghost">Importer un live</Link><Link to="/sessions/nouvelle" className="btn-gold">+ Nouvelle session</Link></>} />

      <div className="mb-5 grid gap-2 sm:grid-cols-[1fr_auto_auto]">
        <input className="input" placeholder="Rechercher une session…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input sm:w-44" value={map} onChange={(e) => setMap(e.target.value)} aria-label="Carte">
          <option value="">Toutes les cartes</option>{[...new Set((sessions || []).map((s) => s.map).filter(Boolean))].sort().map((m) => <option key={m}>{m}</option>)}
        </select>
        <select className="input sm:w-44" value={mode} onChange={(e) => setMode(e.target.value)} aria-label="Mode">
          <option value="">Tous les modes</option>{MODES.map((m) => <option key={m}>{m}</option>)}
        </select>
      </div>

      {sessions === null ? <div className="text-sm text-zinc-500">Chargement…</div>
        : !list.length ? (
          <Empty title="Aucune session">
            {isCoach ? 'Crée ta première session : colle le lien de la VOD, choisis les joueurs, et commence à taguer.' : 'Le coach ne t’a encore ajouté à aucune session.'}
          </Empty>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {list.map((s) => {
              const c = counts[s.id] || { error: 0, good: 0, key: 0 }
              const vod = parseVod(s.vod_url)
              return (
                <Link key={s.id} to={`/sessions/${s.id}`} className="card group flex flex-col p-5 transition hover:border-gold/30 hover:bg-ink-700/60">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[11px] uppercase tracking-[0.18em] text-zinc-500">{fmtDate(s.played_at)} · {s.mode}</div>
                      <h3 className="mt-1.5 line-clamp-2 text-lg font-semibold leading-snug group-hover:text-gold-light">{s.title}</h3>
                    </div>
                    {s.placement != null && (
                      <div className="shrink-0 rounded-xl border border-gold/30 bg-gold/10 px-2.5 py-1.5 text-center">
                        <div className="text-[9px] uppercase tracking-widest text-gold/80">Top</div>
                        <div className="num font-display text-xl font-bold leading-none text-gold-light">{s.placement}</div>
                      </div>
                    )}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5 text-xs text-zinc-400">
                    <span className="rounded-md bg-white/[0.04] px-2 py-1">{s.map}</span>
                    {vod && <span className="rounded-md bg-white/[0.04] px-2 py-1">{vod.type === 'twitch' ? 'Twitch' : 'YouTube'}</span>}
                  </div>
                  <div className="mt-3 line-clamp-1 text-sm text-zinc-400">{s.player_ids.map((id) => rosterById[id]?.name).filter(Boolean).join(' · ') || '—'}</div>
                  <div className="mt-4 flex gap-4 border-t border-white/[0.06] pt-3 text-xs">
                    <span className="text-good">✓ {c.good}</span>
                    <span className="text-bad">✕ {c.error}</span>
                    <span className="text-violet-zen">★ {c.key}</span>
                    <span className="ml-auto text-zinc-500 group-hover:text-gold-light">Ouvrir →</span>
                  </div>
                </Link>
              )
            })}
          </div>
        )}
    </>
  )
}
