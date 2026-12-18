import { CAT, ERR, GOOD, FIGHT_RESULT } from '../lib/constants'
import { VerdictBadge } from './ui'
import { fmtTs, cx } from '../lib/utils'
import { answered, hasAdvantage, yesCount } from '../lib/stats'

export default function TagItem({ t, rosterById, onSeek, onEdit, sessionLabel }) {
  const who = t.is_team || !t.player_ids?.length ? 'Équipe' : t.player_ids.map((id) => rosterById[id]?.name || '?').join(', ')
  const types = [...(t.error_types || []).map((e) => ERR[e]?.label), ...(t.good_types || []).map((g) => GOOD[g]?.label)].filter(Boolean)
  const border = t.verdict === 'error' ? 'before:bg-bad' : t.verdict === 'good' ? 'before:bg-good' : t.verdict === 'todo' ? 'before:bg-gold' : 'before:bg-violet-zen'
  return (
    <div className={cx('card relative overflow-hidden p-4 pl-5 before:absolute before:inset-y-0 before:left-0 before:w-1', border)}>
      <div className="flex items-start gap-3">
        <button type="button" onClick={onSeek} disabled={!onSeek}
          className="num min-w-[76px] shrink-0 rounded-lg border border-gold/30 bg-gold/10 px-2.5 py-1.5 font-display text-sm font-semibold text-gold-light transition hover:bg-gold/20 disabled:cursor-default"
          title="Aller à ce moment">
          ▶ {fmtTs(t.ts)}
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-semibold text-zinc-100">{who}</span>
            <span className="text-zinc-600">·</span>
            <span className="text-sm text-zinc-400">{CAT[t.category]?.label}</span>
            <VerdictBadge v={t.verdict} />
            {t.source === 'auto' && <span className="badge border-white/15 text-zinc-400" title="Détecté automatiquement par le serveur d’analyse">Auto</span>}
          </div>
          {sessionLabel && <div className="mt-0.5 text-xs text-zinc-500">{sessionLabel}</div>}
          {types.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{types.map((x) => <span key={x} className="rounded-md bg-white/[0.05] px-2 py-0.5 text-xs text-zinc-300">{x}</span>)}</div>}
          {t.category === 'fight' && (t.fight_result || answered(t)) && (
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
              {answered(t) && (
                <span className={cx('badge', hasAdvantage(t) ? 'border-good/30 text-good' : 'border-bad/30 text-bad')}>
                  {yesCount(t)}/3 {hasAdvantage(t) ? 'avantage' : 'sans avantage'}
                </span>
              )}
              <span className="text-zinc-500">
                {t.fight_adv != null && <>Avantage {t.fight_adv ? '✓' : '✕'} · </>}
                {t.fight_cover != null && <>Couverture {t.fight_cover ? '✓' : '✕'} · </>}
                {t.fight_timing != null && <>Timing {t.fight_timing ? '✓' : '✕'}</>}
              </span>
              {t.fight_result && <span className="badge border-white/15 text-zinc-300">{FIGHT_RESULT[t.fight_result].label}</span>}
            </div>
          )}
          {t.note && <p className="mt-2 border-l-2 border-gold/30 pl-3 text-sm italic text-zinc-300">{t.note}</p>}
        </div>
        {onEdit && <button type="button" className="no-print shrink-0 rounded-lg p-2 text-zinc-500 hover:bg-white/5 hover:text-gold-light" onClick={onEdit} aria-label="Modifier le tag">✎</button>}
      </div>
    </div>
  )
}
