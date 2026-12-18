// Données d'exemple pour le mode démo uniquement (jamais utilisées avec Supabase).
import { ERROR_TYPES, GOOD_TYPES, CATEGORIES } from './constants'

function rng(seed) {
  let s = seed
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296)
}

const CAT_FOR_ERR = {
  repeek: 'fight', overpush: 'fight', noplates: 'ressources', thirdparty: 'fight', laterotate: 'rotation',
  gas: 'gaz', exposed: 'position', isolated: 'position', notrade: 'trade', unsafe_res: 'trade',
  emptycomms: 'comms', ignoredinfo: 'comms', longloot: 'ressources', tilt: 'mental', forcedfight: 'fight',
}
const CAT_FOR_GOOD = { cleanrotate: 'rotation', goodfight: 'fight', trade: 'trade', callout: 'comms', goodpos: 'position', clutch: 'mental', reset: 'ressources' }

export function demoSeed(roster, uid) {
  const r = rng(42)
  const pick = (arr) => arr[Math.floor(r() * arr.length)]
  const q4 = roster.slice(0, 4).map((p) => p.id)
  const q4b = [roster[0], roster[4], roster[5], roster[6]].map((p) => p.id)
  const specs = [
    { title: 'Scrim du lundi — game 2', map: 'Verdansk', mode: 'Scrim', played_at: '2026-11-23', placement: 9, player_ids: q4, goodBias: 0.35 },
    { title: 'Ranked soir — top 4 frustrant', map: 'Rebirth Island', mode: 'Resurgence', played_at: '2026-11-30', placement: 4, player_ids: q4, goodBias: 0.45 },
    { title: 'Cash cup qualif — game 1', map: 'Hajin', mode: 'Tournoi', played_at: '2026-12-07', placement: 6, player_ids: q4b, goodBias: 0.5 },
    { title: 'Scrim ZENITH vs Nova', map: 'Verdansk', mode: 'BR Quads', played_at: '2026-12-14', placement: 2, player_ids: q4, goodBias: 0.6 },
  ]
  const sessions = []
  const tags = []
  specs.forEach((sp) => {
    const id = uid()
    sessions.push({ id, vod_url: '', notes: 'Session d’exemple (mode démo).', created_at: new Date(sp.played_at).toISOString(), ...sp, goodBias: undefined })
    let ts = 60 + Math.floor(r() * 90)
    const n = 26 + Math.floor(r() * 8)
    for (let i = 0; i < n; i++) {
      ts += 25 + Math.floor(r() * 70)
      const roll = r()
      const verdict = roll < 0.1 ? 'key' : roll < 0.1 + sp.goodBias ? 'good' : 'error'
      const team = r() < 0.12
      const player_ids = team ? [] : [pick(sp.player_ids)]
      let category, error_types = [], good_types = []
      if (verdict === 'error') { const e = pick(ERROR_TYPES).id; error_types = [e]; category = CAT_FOR_ERR[e] }
      else if (verdict === 'good') { const g = pick(GOOD_TYPES).id; good_types = [g]; category = CAT_FOR_GOOD[g] }
      else category = pick(CATEGORIES).id
      const t = {
        id: uid(), session_id: id, ts, player_ids, is_team: team, category, verdict, error_types, good_types,
        fight_adv: null, fight_cover: null, fight_timing: null, fight_result: null,
        note: verdict === 'error' ? 'Attendre l’info du mate, recharger plaques, puis reprendre l’angle avec un trade prêt.' : '',
        created_at: new Date(sp.played_at).toISOString(),
      }
      if (category === 'fight') {
        const goodish = verdict === 'good'
        t.fight_adv = r() < (goodish ? 0.8 : 0.35)
        t.fight_cover = r() < (goodish ? 0.75 : 0.4)
        t.fight_timing = r() < (goodish ? 0.7 : 0.45)
        const yes = [t.fight_adv, t.fight_cover, t.fight_timing].filter(Boolean).length
        const w = yes >= 2 ? 0.72 : 0.3
        const x = r()
        t.fight_result = x < w ? 'won' : x < w + 0.1 ? 'trade' : x < 0.95 ? 'lost' : 'avoided'
      }
      tags.push(t)
    }
  })
  sessions.forEach((s) => delete s.goodBias)
  const debriefs = [{ id: uid(), roster_id: roster[0].id, session_id: sessions[3].id, success: 'Callouts propres en fin de zone, format complet à chaque contact.', fix: 'Arrêter de re-peek le même angle après un knock.', created_at: new Date('2026-12-14').toISOString() }]
  return { sessions, tags, debriefs }
}
