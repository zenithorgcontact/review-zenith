import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/store'
import { useApp } from '../lib/app'
import { PILLARS } from '../lib/constants'
import { PageHeader, Section, Empty } from '../components/ui'
import ReportBody from '../components/ReportBody'
import { buildReport, tagsForPlayer } from '../lib/stats'
import { copyText, pct } from '../lib/utils'
import { postWebhook } from '../lib/discord'

export default function TeamReport() {
  const { roster, toast } = useApp()
  const [sessions, setSessions] = useState(null)
  const [tags, setTags] = useState([])
  const [webhook, setWebhook] = useState('')
  useEffect(() => {
    api.sessions().then(setSessions); api.allTags().then(setTags)
    api.getSetting('discord_webhook').then(setWebhook).catch(() => {})
  }, [])

  const report = useMemo(() => buildReport(tags, sessions || []), [tags, sessions])
  const rows = useMemo(() => roster.map((r) => ({ r, rep: buildReport(tagsForPlayer(tags, r.id), sessions || []) })).filter((x) => x.rep.count), [roster, tags, sessions])
  const placements = (sessions || []).filter((s) => s.placement != null)
  const avgTop = placements.length ? (placements.reduce((a, s) => a + s.placement, 0) / placements.length).toFixed(1) : '—'

  const text = () => [
    '## 🌀 ZENITH — Rapport d’équipe',
    `${report.sessions} session(s) · top moyen ${avgTop} · score global **${pct(report.global)}**`,
    `Fights gagnés **${pct(report.fights.winRate)}** · pris avec avantage **${pct(report.fights.advRate)}** · victoire avec/sans avantage **${pct(report.fights.winWithAdv)}** / **${pct(report.fights.winWithoutAdv)}**`,
    '', '**Piliers**', ...PILLARS.map((p) => `• ${p.label} : **${pct(report.pillars[p.id].score)}**`),
    '', '**Erreurs d’équipe principales**', ...report.plan.map((e, i) => `${i + 1}. **${e.label}** ×${e.count} — ${e.drill}`),
    '', '**Classement (score global)**', ...[...rows].sort((a, b) => (b.rep.global ?? 0) - (a.rep.global ?? 0)).map(({ r, rep }) => `• ${r.name} : ${pct(rep.global)} (${rep.count} tags)`),
  ].join('\n')

  return (
    <>
      <PageHeader eyebrow="Rapport d’équipe" title="ZENITH — vue globale" sub={`Top moyen : ${avgTop} sur ${placements.length} game(s)`}
        actions={<>
          <button className="btn-ghost" onClick={async () => { await copyText(text()); toast('Rapport d’équipe copié') }}>Copier pour Discord</button>
          {webhook && <button className="btn-ghost" onClick={() => postWebhook(webhook, text()).then(() => toast('Posté sur Discord'), (e) => toast(e.message, 'err'))}>Poster sur Discord</button>}
          <button className="btn-gold" onClick={() => window.print()}>Exporter en PDF</button>
        </>} />
      {sessions === null ? <div className="text-sm text-zinc-500">Chargement…</div> : !tags.length ? <Empty title="Aucun tag">Les rapports se calculent dès les premiers tags.</Empty> : (
        <div className="space-y-5">
          <ReportBody report={report} />
          <Section title="Comparatif joueurs">
            <div className="-mx-5 overflow-x-auto px-5">
              <table className="w-full min-w-[720px] text-sm">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-wider text-zinc-500">
                    <th className="py-2 pr-3 font-semibold">Joueur</th>
                    <th className="px-2 py-2 text-right font-semibold">Global</th>
                    {PILLARS.map((p) => <th key={p.id} className="px-2 py-2 text-right font-semibold">{p.label}</th>)}
                    <th className="px-2 py-2 text-right font-semibold">Fights</th>
                    <th className="px-2 py-2 text-right font-semibold">Avantage</th>
                    <th className="py-2 pl-2 font-semibold">Erreur n°1</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ r, rep }) => (
                    <tr key={r.id} className="border-t border-white/[0.06]">
                      <td className="py-2.5 pr-3"><Link to={`/rapports/${r.id}`} className="font-semibold text-zinc-100 hover:text-gold-light">{r.name}</Link></td>
                      <td className="num px-2 text-right font-semibold text-gold-light">{pct(rep.global)}</td>
                      {PILLARS.map((p) => <td key={p.id} className="num px-2 text-right text-zinc-300">{pct(rep.pillars[p.id].score)}</td>)}
                      <td className="num px-2 text-right text-zinc-300">{pct(rep.fights.winRate)}</td>
                      <td className="num px-2 text-right text-zinc-300">{pct(rep.fights.advRate)}</td>
                      <td className="py-2.5 pl-2 text-zinc-400">{rep.errors[0]?.label || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>
        </div>
      )}
    </>
  )
}
