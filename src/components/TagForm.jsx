import { useState } from 'react'
import { CATEGORIES, VERDICTS, ERROR_TYPES, GOOD_TYPES, FIGHT_QUESTIONS, FIGHT_RESULTS } from '../lib/constants'
import { Toggle } from './ui'
import { fmtTs, parseTs, cx } from '../lib/utils'
import { yesCount } from '../lib/stats'

export const emptyTag = (ts = 0) => ({
  ts, player_ids: [], is_team: false, category: 'fight', verdict: 'error', error_types: [], good_types: [],
  fight_adv: null, fight_cover: null, fight_timing: null, fight_result: null, note: '',
})

function YesNo({ value, onChange }) {
  return (
    <div className="flex shrink-0 overflow-hidden rounded-lg border border-white/10">
      {[[true, 'Oui'], [false, 'Non']].map(([v, l]) => (
        <button key={l} type="button" onClick={() => onChange(value === v ? null : v)}
          className={cx('px-3.5 py-1.5 text-sm font-semibold transition', value === v ? (v ? 'bg-good/20 text-good' : 'bg-bad/20 text-bad') : 'text-zinc-500 hover:text-zinc-200')}>
          {l}
        </button>
      ))}
    </div>
  )
}

export default function TagForm({ initial, players, onSave, onCancel, onDelete, getTime }) {
  const [t, setT] = useState(initial)
  const [tsText, setTsText] = useState(fmtTs(initial.ts))
  const [busy, setBusy] = useState(false)
  const set = (patch) => setT((p) => ({ ...p, ...patch }))
  const toggleIn = (key, id) => set({ [key]: t[key].includes(id) ? t[key].filter((x) => x !== id) : [...t[key], id] })
  const isFight = t.category === 'fight'
  const yes = yesCount(t)
  const answeredAll = FIGHT_QUESTIONS.every((q) => t[q.key] !== null)

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    const clean = {
      ...t,
      ts: parseTs(tsText),
      error_types: t.verdict === 'error' ? t.error_types : [],
      good_types: t.verdict === 'good' ? t.good_types : [],
      ...(isFight ? {} : { fight_adv: null, fight_cover: null, fight_timing: null, fight_result: null }),
    }
    try { await onSave(clean) } finally { setBusy(false) }
  }

  const valid = (t.is_team || t.player_ids.length) && t.category && t.verdict

  return (
    <form onSubmit={submit} className="space-y-5">
      {/* Timestamp */}
      <div className="flex items-end gap-2">
        <div className="flex-1">
          <label className="label" htmlFor="ts">Timestamp</label>
          <input id="ts" className="input num font-display text-lg tracking-wider text-gold-light" value={tsText} onChange={(e) => setTsText(e.target.value)} placeholder="1:23:45" />
        </div>
        {getTime && (
          <button type="button" className="btn-ghost" onClick={() => { const s = getTime(); if (s != null) setTsText(fmtTs(s)) }} title="Reprendre le temps du lecteur">⟳ Lecteur</button>
        )}
      </div>

      {/* Joueurs */}
      <div>
        <span className="label">Joueur(s) concerné(s)</span>
        <div className="flex flex-wrap gap-2">
          <Toggle on={t.is_team} onClick={() => set({ is_team: !t.is_team, player_ids: [] })}>👥 Équipe</Toggle>
          {players.map((p) => (
            <Toggle key={p.id} on={t.player_ids.includes(p.id)} onClick={() => set({ is_team: false, player_ids: t.player_ids.includes(p.id) ? t.player_ids.filter((x) => x !== p.id) : [...t.player_ids, p.id] })}>{p.name}</Toggle>
          ))}
        </div>
      </div>

      {/* Catégorie */}
      <div>
        <span className="label">Catégorie</span>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => <Toggle key={c.id} on={t.category === c.id} onClick={() => set({ category: c.id })}>{c.label}</Toggle>)}
        </div>
      </div>

      {/* Verdict */}
      <div>
        <span className="label">Verdict</span>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {VERDICTS.map((v) => (
            <button key={v.id} type="button" onClick={() => set({ verdict: v.id })}
              className={cx('rounded-xl border px-2 py-2.5 text-center text-[13px] font-semibold leading-tight transition', t.verdict === v.id ? v.cls : 'border-white/10 text-zinc-500 hover:text-zinc-200')}>
              <div className="text-base">{v.icon}</div>{v.id === 'key' ? 'Moment clé' : v.label}
            </button>
          ))}
        </div>
      </div>

      {t.verdict === 'error' && (
        <div>
          <span className="label">Type d’erreur</span>
          <div className="flex flex-wrap gap-2">
            {ERROR_TYPES.map((e) => <Toggle key={e.id} on={t.error_types.includes(e.id)} onClick={() => toggleIn('error_types', e.id)}>{e.label}</Toggle>)}
          </div>
        </div>
      )}
      {t.verdict === 'good' && (
        <div>
          <span className="label">Bonne action</span>
          <div className="flex flex-wrap gap-2">
            {GOOD_TYPES.map((g) => <Toggle key={g.id} on={t.good_types.includes(g.id)} onClick={() => toggleIn('good_types', g.id)}>{g.label}</Toggle>)}
          </div>
        </div>
      )}

      {/* Fight : 3 questions + résultat */}
      {isFight && (
        <div className="rounded-xl border border-gold/20 bg-gold/[0.04] p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <span className="eyebrow">Les 3 questions</span>
            {answeredAll && (
              <span className={cx('badge', yes >= 2 ? 'border-good/40 text-good' : 'border-bad/40 text-bad')}>
                {yes}/3 · {yes >= 2 ? 'avec avantage' : 'sans avantage'}
              </span>
            )}
          </div>
          <div className="space-y-2.5">
            {FIGHT_QUESTIONS.map((q) => (
              <div key={q.key} className="flex items-center justify-between gap-3">
                <span className="text-sm text-zinc-300">{q.label}</span>
                <YesNo value={t[q.key]} onChange={(v) => set({ [q.key]: v })} />
              </div>
            ))}
          </div>
          <div className="mt-4">
            <span className="label">Résultat du fight</span>
            <div className="grid grid-cols-4 gap-2">
              {FIGHT_RESULTS.map((r) => <Toggle key={r.id} className="justify-center" on={t.fight_result === r.id} onClick={() => set({ fight_result: t.fight_result === r.id ? null : r.id })}>{r.label}</Toggle>)}
            </div>
          </div>
        </div>
      )}

      <div>
        <label className="label" htmlFor="note">Ce qu’il fallait faire</label>
        <textarea id="note" rows={3} className="input" value={t.note || ''} onChange={(e) => set({ note: e.target.value })} placeholder="Ex : se replier derrière le container, recharger 3 plaques, attendre le trade de Mazza." />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {onDelete && <button type="button" className="btn-danger" onClick={onDelete}>Supprimer</button>}
        <div className="ml-auto flex gap-2">
          <button type="button" className="btn-ghost" onClick={onCancel}>Annuler</button>
          <button className="btn-gold" disabled={!valid || busy}>{t.id ? 'Enregistrer' : 'Ajouter le tag'}</button>
        </div>
      </div>
    </form>
  )
}
