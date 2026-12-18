// Mise en forme Discord (markdown) + envoi webhook.
import { CAT, ERR, GOOD, VERDICT, PILLARS, FIGHT_RESULT } from './constants'
import { fmtTs, vodLinkAt, fmtDate, pct } from './utils'
import { hasAdvantage, answered } from './stats'

const names = (t, rosterById) => (t.is_team || !t.player_ids?.length ? 'Équipe' : t.player_ids.map((id) => rosterById[id]?.name || '?').join(', '))
const vIcon = { error: '❌', good: '✅', key: '⭐', todo: '❔' }

export function tagLine(t, session, rosterById) {
  const link = session.vod_url ? `[${fmtTs(t.ts)}](<${vodLinkAt(session.vod_url, t.ts)}>)` : `\`${fmtTs(t.ts)}\``
  const types = [...(t.error_types || []).map((e) => ERR[e]?.label), ...(t.good_types || []).map((g) => GOOD[g]?.label)].filter(Boolean).join(', ')
  let fight = ''
  if (t.category === 'fight' && t.fight_result) {
    fight = ` · ${FIGHT_RESULT[t.fight_result].label}${answered(t) ? (hasAdvantage(t) ? ' (avec avantage)' : ' (sans avantage)') : ''}`
  }
  const note = t.note ? `\n   → _${t.note.trim()}_` : ''
  return `${vIcon[t.verdict]} ${link} **${names(t, rosterById)}** — ${CAT[t.category]?.label}${types ? ` : ${types}` : ''}${fight}${note}`
}

export function sessionSummary(session, tags, rosterById) {
  const players = session.player_ids.map((id) => rosterById[id]?.name).filter(Boolean).join(', ')
  const g = tags.filter((t) => t.verdict === 'good').length
  const e = tags.filter((t) => t.verdict === 'error').length
  const k = tags.filter((t) => t.verdict === 'key').length
  const head = [
    `## 🌀 ZENITH — Review : ${session.title}`,
    `🗺️ ${session.map} · ${session.mode} · ${fmtDate(session.played_at)}${session.placement ? ` · **Top ${session.placement}**` : ''}`,
    players ? `👥 ${players}` : '',
    session.vod_url ? `🎬 <${session.vod_url}>` : '',
    `✅ ${g} bonnes actions · ❌ ${e} erreurs · ⭐ ${k} moments clés`,
  ].filter(Boolean)
  const keys = tags.filter((t) => t.verdict === 'key')
  const lines = [...head, '']
  if (keys.length) lines.push('**⭐ À revoir en équipe**', ...keys.map((t) => tagLine(t, session, rosterById)), '')
  lines.push('**Timeline**', ...tags.filter((t) => t.verdict !== 'key').map((t) => tagLine(t, session, rosterById)))
  return lines.join('\n')
}

export function playerReportText(player, report, tags, sessionsById, rosterById) {
  const lines = [
    `## 🌀 ZENITH — Rapport joueur : ${player.name}`,
    `${report.sessions} session(s) · ${report.count} tags · score global **${pct(report.global)}**`,
    '',
    '**Piliers**',
    ...PILLARS.map((p) => `• ${p.label} : **${pct(report.pillars[p.id].score)}** (${report.pillars[p.id].good}✅ / ${report.pillars[p.id].error}❌)`),
    '',
    '**Fights**',
    `• Gagnés : **${pct(report.fights.winRate)}** (${report.fights.won}/${report.fights.engaged})`,
    `• Pris avec avantage : **${pct(report.fights.advRate)}**`,
    `• Victoire avec avantage : **${pct(report.fights.winWithAdv)}** · sans avantage : **${pct(report.fights.winWithoutAdv)}**`,
    '',
  ]
  if (report.errors.length) lines.push('**Erreurs récurrentes**', ...report.errors.slice(0, 3).map((e) => `• ${e.label} ×${e.count}`), '')
  if (report.strengths.length) lines.push('**Points forts**', ...report.strengths.slice(0, 3).map((g) => `• ${g.label} ×${g.count}`), '')
  if (report.plan.length) lines.push('**Plan de travail**', ...report.plan.map((e, i) => `${i + 1}. **${e.label}** — ${e.drill}`), '')
  const errs = tags.filter((t) => t.verdict === 'error').slice(-5)
  if (errs.length) {
    lines.push('**Moments à revoir**')
    errs.forEach((t) => { const s = sessionsById[t.session_id]; if (s) lines.push(tagLine(t, s, rosterById)) })
  }
  return lines.join('\n')
}

export function debriefText(player, d, session) {
  return [
    `## 🌀 Débrief — ${player.name}${session ? ` · ${session.title}` : ''}`,
    `✅ **Réussi :** ${d.success || '—'}`,
    `🎯 **À corriger :** ${d.fix || '—'}`,
  ].join('\n')
}

// Discord limite chaque message à 2000 caractères : on découpe par lignes.
export function chunk(text, max = 1900) {
  const out = []; let cur = ''
  for (const line of text.split('\n')) {
    if ((cur + '\n' + line).length > max) { if (cur) out.push(cur); cur = line.slice(0, max) }
    else cur = cur ? cur + '\n' + line : line
  }
  if (cur) out.push(cur)
  return out
}

export async function postWebhook(url, text) {
  if (!/^https:\/\/(?:\w+\.)?discord(?:app)?\.com\/api\/webhooks\//.test(url)) throw new Error('URL de webhook Discord invalide')
  for (const content of chunk(text)) {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content, username: 'ZENITH Review', allowed_mentions: { parse: [] } }) })
    if (!res.ok) throw new Error(`Discord a répondu ${res.status}`)
  }
}

export { VERDICT }
