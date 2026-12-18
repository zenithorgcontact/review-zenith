import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../lib/store'
import { useApp } from '../lib/app'
import { PageHeader, Empty, Section } from '../components/ui'
import ReportBody from '../components/ReportBody'
import TagItem from '../components/TagItem'
import { buildReport, tagsForPlayer } from '../lib/stats'
import { copyText, fmtDate, vodLinkAt } from '../lib/utils'
import { playerReportText, debriefText, postWebhook } from '../lib/discord'

function Debriefs({ player, sessions, isCoach, toast, webhook }) {
  const { ask } = useApp()
  const [list, setList] = useState([])
  const [form, setForm] = useState({ success: '', fix: '', session_id: '' })
  const load = () => api.debriefs(player.id).then(setList)
  useEffect(() => { load() }, [player.id])
  const sById = Object.fromEntries(sessions.map((s) => [s.id, s]))

  async function add(e) {
    e.preventDefault()
    await api.saveDebrief({ roster_id: player.id, session_id: form.session_id || null, success: form.success, fix: form.fix })
    setForm({ success: '', fix: '', session_id: '' }); load(); toast('Débrief enregistré')
  }
  return (
    <Section title="Fiches de débrief">
      {isCoach && (
        <form onSubmit={add} className="no-print mb-5 grid gap-3 rounded-xl border border-white/[0.06] bg-ink-900/60 p-4 md:grid-cols-2">
          <div>
            <label className="label" htmlFor="ok">✓ 1 chose réussie</label>
            <textarea id="ok" rows={2} required className="input" value={form.success} onChange={(e) => setForm({ ...form, success: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="fx">→ 1 chose à corriger</label>
            <textarea id="fx" rows={2} required className="input" value={form.fix} onChange={(e) => setForm({ ...form, fix: e.target.value })} />
          </div>
          <select className="input" value={form.session_id} onChange={(e) => setForm({ ...form, session_id: e.target.value })} aria-label="Session liée">
            <option value="">Sans session liée</option>
            {sessions.map((s) => <option key={s.id} value={s.id}>{fmtDate(s.played_at)} — {s.title}</option>)}
          </select>
          <button className="btn-gold">Ajouter le débrief</button>
        </form>
      )}
      {list.length ? (
        <div className="grid gap-3 md:grid-cols-2">
          {list.map((d) => (
            <div key={d.id} className="rounded-xl border border-white/[0.06] bg-ink-900/40 p-4">
              <div className="mb-2 flex items-center justify-between gap-2 text-xs text-zinc-500">
                <span>{fmtDate(d.created_at.slice(0, 10))}{d.session_id && sById[d.session_id] ? ` · ${sById[d.session_id].title}` : ''}</span>
                <span className="no-print flex gap-2">
                  <button className="hover:text-gold-light" onClick={async () => { await copyText(debriefText(player, d, sById[d.session_id])); toast('Débrief copié') }}>Copier</button>
                  {isCoach && webhook && <button className="hover:text-gold-light" onClick={() => postWebhook(webhook, debriefText(player, d, sById[d.session_id])).then(() => toast('Débrief posté'), (e) => toast(e.message, 'err'))}>Poster</button>}
                  {isCoach && <button className="hover:text-bad" onClick={async () => { if (await ask('Supprimer ce débrief ?')) { await api.deleteDebrief(d.id); load() } }}>Suppr.</button>}
                </span>
              </div>
              <p className="text-sm"><span className="font-semibold text-good">✓ Réussi : </span><span className="text-zinc-200">{d.success}</span></p>
              <p className="mt-1.5 text-sm"><span className="font-semibold text-gold-light">→ À corriger : </span><span className="text-zinc-200">{d.fix}</span></p>
            </div>
          ))}
        </div>
      ) : <p className="text-sm text-zinc-500">Aucun débrief pour l’instant.</p>}
    </Section>
  )
}

export default function PlayerReport() {
  const { rosterId } = useParams()
  const { isCoach, me, rosterById, toast } = useApp()
  const [sessions, setSessions] = useState(null)
  const [tags, setTags] = useState([])
  const [webhook, setWebhook] = useState('')
  const player = rosterById[rosterId]
  const allowed = isCoach || me?.roster_id === rosterId

  useEffect(() => {
    if (!allowed) return
    api.sessions().then(setSessions)
    api.allTags().then(setTags)
    if (isCoach) api.getSetting('discord_webhook').then(setWebhook).catch(() => {})
  }, [allowed, isCoach])

  const ptags = useMemo(() => tagsForPlayer(tags, rosterId), [tags, rosterId])
  const report = useMemo(() => buildReport(ptags, sessions || []), [ptags, sessions])
  const sById = useMemo(() => Object.fromEntries((sessions || []).map((s) => [s.id, s])), [sessions])

  if (!allowed) return <Empty title="Accès réservé">Tu ne peux consulter que ton propre rapport.</Empty>
  if (!player) return <div className="text-sm text-zinc-500">Chargement…</div>

  const text = () => playerReportText(player, report, [...ptags].sort((a, b) => (sById[a.session_id]?.played_at || '').localeCompare(sById[b.session_id]?.played_at || '') || a.ts - b.ts), sById, rosterById)
  const toReview = ptags.filter((t) => t.verdict !== 'good').sort((a, b) => (sById[b.session_id]?.played_at || '').localeCompare(sById[a.session_id]?.played_at || '') || a.ts - b.ts).slice(0, 8)

  return (
    <>
      <PageHeader eyebrow="Rapport joueur" title={player.name}
        sub={`@${player.discord || '—'} · généré le ${new Date().toLocaleDateString('fr-FR')}`}
        actions={<>
          <button className="btn-ghost" onClick={async () => { const ok = await copyText(text()); toast(ok ? 'Rapport copié pour Discord' : 'Copie impossible') }}>Copier pour Discord</button>
          {isCoach && webhook && <button className="btn-ghost" onClick={() => postWebhook(webhook, text()).then(() => toast('Rapport posté sur Discord'), (e) => toast(e.message, 'err'))}>Poster sur Discord</button>}
          <button className="btn-gold" onClick={() => window.print()}>Exporter en PDF</button>
        </>} />

      {sessions === null ? <div className="text-sm text-zinc-500">Chargement…</div>
        : !ptags.length ? <Empty title="Pas encore de tags">Le rapport se remplira dès que des actions seront taguées pour {player.name}.</Empty>
          : (
            <div className="space-y-5">
              <ReportBody report={report} />
              <Debriefs player={player} sessions={(sessions || []).filter((s) => s.player_ids.includes(player.id))} isCoach={isCoach} toast={toast} webhook={webhook} />
              <Section title="Moments à revoir">
                <div className="space-y-2.5">
                  {toReview.map((t) => {
                    const s = sById[t.session_id]
                    return (
                      <TagItem key={t.id} t={t} rosterById={rosterById}
                        sessionLabel={s && <Link to={`/sessions/${s.id}`} className="hover:text-gold-light">{fmtDate(s.played_at)} · {s.title}</Link>}
                        onSeek={s?.vod_url ? () => window.open(vodLinkAt(s.vod_url, t.ts), '_blank', 'noopener') : null} />
                    )
                  })}
                </div>
              </Section>
            </div>
          )}
    </>
  )
}
