import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { api } from '../lib/store'
import { useApp } from '../lib/app'
import { PILLARS } from '../lib/constants'
import { PageHeader, Empty } from '../components/ui'
import { buildReport, tagsForPlayer } from '../lib/stats'
import { pct } from '../lib/utils'

export default function Reports() {
  const { me, isCoach, roster } = useApp()
  const [sessions, setSessions] = useState([])
  const [tags, setTags] = useState(null)

  useEffect(() => {
    if (!isCoach) return
    api.sessions().then(setSessions)
    api.allTags().then(setTags)
  }, [isCoach])

  const rows = useMemo(() => roster.map((r) => ({ r, rep: buildReport(tagsForPlayer(tags || [], r.id), sessions) })), [roster, tags, sessions])

  if (!isCoach) {
    if (me?.roster_id) return <Navigate to={`/rapports/${me.roster_id}`} replace />
    return <Empty title="Compte non lié au roster">Demande au coach de lier ton compte à ton pseudo dans le roster.</Empty>
  }

  return (
    <>
      <PageHeader eyebrow="Rapports" title="Rapports joueurs" sub="Calculés automatiquement à partir de tous les tags."
        actions={<Link to="/rapports/equipe" className="btn-gold">Rapport d’équipe</Link>} />
      {tags === null ? <div className="text-sm text-zinc-500">Chargement…</div> : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map(({ r, rep }) => (
            <Link key={r.id} to={`/rapports/${r.id}`} className={`card group p-5 transition hover:border-gold/30 ${r.active ? '' : 'opacity-50'}`}>
              <div className="flex items-start justify-between">
                <div>
                  <div className="font-display text-lg font-semibold text-zinc-50 group-hover:text-gold-light">{r.name}</div>
                  <div className="text-xs text-zinc-500">@{r.discord || '—'} · {rep.sessions} session(s) · {rep.count} tags</div>
                </div>
                <div className="text-right">
                  <div className="num font-display text-2xl font-bold text-gold-light">{pct(rep.global)}</div>
                  <div className="text-[10px] uppercase tracking-widest text-zinc-500">global</div>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-5 gap-1.5" aria-label="Scores par pilier">
                {PILLARS.map((p) => {
                  const s = rep.pillars[p.id].score
                  return (
                    <div key={p.id} title={`${p.label} : ${pct(s)}`}>
                      <div className="flex h-12 items-end overflow-hidden rounded-md bg-white/[0.04]">
                        <div className="w-full rounded-t-[4px]" style={{ height: `${(s ?? 0) * 100}%`, background: p.color }} />
                      </div>
                      <div className="mt-1 truncate text-center text-[9px] uppercase tracking-wide text-zinc-500">{p.label.split(' ')[0]}</div>
                    </div>
                  )
                })}
              </div>
              <div className="mt-3 flex justify-between border-t border-white/[0.06] pt-3 text-xs text-zinc-400">
                <span>Fights gagnés <b className="text-zinc-200">{pct(rep.fights.winRate)}</b></span>
                <span>Avec avantage <b className="text-zinc-200">{pct(rep.fights.advRate)}</b></span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  )
}
