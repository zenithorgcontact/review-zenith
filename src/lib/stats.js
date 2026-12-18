// Calcul automatique des rapports à partir des tags.
import { CAT, ERR, GOOD, PILLARS, ERROR_TYPES, GOOD_TYPES } from './constants'

// Piliers touchés par un tag : via les types d'erreur / bonne action cochés,
// sinon via la catégorie. Les « moments clés » ne comptent pas dans les scores.
export function tagPillars(t) {
  if (t.verdict === 'error' && t.error_types?.length) return [...new Set(t.error_types.map((e) => ERR[e]?.pillar).filter(Boolean))]
  if (t.verdict === 'good' && t.good_types?.length) return [...new Set(t.good_types.map((g) => GOOD[g]?.pillar).filter(Boolean))]
  if (t.verdict === 'key') return []
  return [CAT[t.category]?.pillar].filter(Boolean)
}

export const yesCount = (t) => [t.fight_adv, t.fight_cover, t.fight_timing].filter((x) => x === true).length
export const answered = (t) => [t.fight_adv, t.fight_cover, t.fight_timing].some((x) => x !== null && x !== undefined)
export const hasAdvantage = (t) => yesCount(t) >= 2

export function isFight(t) { return t.category === 'fight' && !!t.fight_result }

function ratio(a, b) { return b ? a / b : null }

export function pillarScores(tags) {
  const acc = Object.fromEntries(PILLARS.map((p) => [p.id, { good: 0, error: 0 }]))
  for (const t of tags) {
    if (t.verdict !== 'good' && t.verdict !== 'error') continue
    for (const p of tagPillars(t)) acc[p][t.verdict]++
  }
  const out = {}
  for (const p of PILLARS) out[p.id] = { ...acc[p.id], score: ratio(acc[p.id].good, acc[p.id].good + acc[p.id].error) }
  return out
}

export function fightStats(tags) {
  const fights = tags.filter(isFight)
  const engaged = fights.filter((t) => t.fight_result !== 'avoided')
  const won = engaged.filter((t) => t.fight_result === 'won').length
  const withQ = engaged.filter(answered)
  const adv = withQ.filter(hasAdvantage)
  const noAdv = withQ.filter((t) => !hasAdvantage(t))
  const w = (arr) => arr.filter((t) => t.fight_result === 'won').length
  return {
    total: fights.length,
    engaged: engaged.length,
    avoided: fights.length - engaged.length,
    won,
    lost: engaged.filter((t) => t.fight_result === 'lost').length,
    traded: engaged.filter((t) => t.fight_result === 'trade').length,
    winRate: ratio(won, engaged.length),
    advRate: ratio(adv.length, withQ.length),
    advCount: adv.length,
    noAdvCount: noAdv.length,
    winWithAdv: ratio(w(adv), adv.length),
    winWithoutAdv: ratio(w(noAdv), noAdv.length),
  }
}

export function topErrors(tags, n = 5) {
  const c = {}
  tags.filter((t) => t.verdict === 'error').forEach((t) => t.error_types?.forEach((e) => (c[e] = (c[e] || 0) + 1)))
  return ERROR_TYPES.filter((e) => c[e.id]).map((e) => ({ ...e, count: c[e.id] })).sort((a, b) => b.count - a.count).slice(0, n)
}
export function topStrengths(tags, n = 5) {
  const c = {}
  tags.filter((t) => t.verdict === 'good').forEach((t) => t.good_types?.forEach((g) => (c[g] = (c[g] || 0) + 1)))
  return GOOD_TYPES.filter((g) => c[g.id]).map((g) => ({ ...g, count: c[g.id] })).sort((a, b) => b.count - a.count).slice(0, n)
}

export function globalScore(tags) {
  const g = tags.filter((t) => t.verdict === 'good').length
  const e = tags.filter((t) => t.verdict === 'error').length
  return ratio(g, g + e)
}

export const tagsForPlayer = (tags, rosterId) => tags.filter((t) => t.player_ids?.includes(rosterId))

export function buildReport(tags, sessions) {
  const sessionIds = new Set(tags.map((t) => t.session_id))
  const sorted = [...sessions].filter((s) => sessionIds.has(s.id)).sort((a, b) => a.played_at.localeCompare(b.played_at))
  const evolution = sorted.map((s) => {
    const st = tags.filter((t) => t.session_id === s.id)
    const ps = pillarScores(st)
    return { session: s, global: globalScore(st), ...Object.fromEntries(PILLARS.map((p) => [p.id, ps[p.id].score])) }
  })
  const errors = topErrors(tags, 6)
  return {
    count: tags.length,
    good: tags.filter((t) => t.verdict === 'good').length,
    error: tags.filter((t) => t.verdict === 'error').length,
    key: tags.filter((t) => t.verdict === 'key').length,
    sessions: sorted.length,
    global: globalScore(tags),
    pillars: pillarScores(tags),
    fights: fightStats(tags),
    errors,
    strengths: topStrengths(tags, 6),
    plan: errors.slice(0, 3),
    evolution,
  }
}
