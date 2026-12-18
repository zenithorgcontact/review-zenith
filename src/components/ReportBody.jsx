import { PillarBars, Section, Stat } from './ui'
import EvolutionChart from './EvolutionChart'
import { pct } from '../lib/utils'

function Bar({ value, cls }) {
  return (
    <div className="bar-track h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
      <div className={`h-full rounded-full ${cls}`} style={{ width: `${(value ?? 0) * 100}%` }} />
    </div>
  )
}

export default function ReportBody({ report }) {
  const f = report.fights
  const maxErr = Math.max(1, ...report.errors.map((e) => e.count))
  const maxGood = Math.max(1, ...report.strengths.map((g) => g.count))
  const gap = f.winWithAdv != null && f.winWithoutAdv != null ? f.winWithAdv - f.winWithoutAdv : null

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat accent label="Score global" value={pct(report.global)} sub={`${report.good} bonnes · ${report.error} erreurs`} />
        <Stat label="Fights gagnés" value={pct(f.winRate)} sub={`${f.won} / ${f.engaged} fights${f.avoided ? ` · ${f.avoided} évité(s)` : ''}`} />
        <Stat label="Pris avec avantage" value={pct(f.advRate)} sub="≥ 2 « oui » sur 3" />
        <Stat label="Sessions" value={report.sessions} sub={`${report.count} tags · ${report.key} moments clés`} />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Section title="5 piliers">
          <PillarBars pillars={report.pillars} />
          <p className="mt-4 text-xs text-zinc-500">Score = % de bonnes actions parmi les actions taguées (bonnes + erreurs) du pilier.</p>
        </Section>

        <section className="card-gold p-5">
          <div className="eyebrow print-gold mb-1">Indicateur principal du game sense</div>
          <h2 className="mb-5 text-lg font-semibold">Victoire selon l’avantage</h2>
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-xl border border-good/20 bg-good/[0.05] p-4">
              <div className="text-xs uppercase tracking-wider text-good">Avec avantage</div>
              <div className="num mt-1 font-display text-4xl font-bold text-zinc-50">{pct(f.winWithAdv)}</div>
              <div className="mt-1 text-xs text-zinc-500">{f.advCount} fight(s)</div>
            </div>
            <div className="rounded-xl border border-bad/20 bg-bad/[0.05] p-4">
              <div className="text-xs uppercase tracking-wider text-bad">Sans avantage</div>
              <div className="num mt-1 font-display text-4xl font-bold text-zinc-50">{pct(f.winWithoutAdv)}</div>
              <div className="mt-1 text-xs text-zinc-500">{f.noAdvCount} fight(s)</div>
            </div>
          </div>
          <p className="mt-4 text-sm text-zinc-300">
            {gap == null ? 'Réponds aux 3 questions sur chaque fight pour activer cet indicateur.'
              : gap > 0.15 ? <>Écart de <b className="text-gold-light">{Math.round(gap * 100)} pts</b> : choisir ses fights paie. L’objectif est d’augmenter la part de fights pris avec avantage ({pct(f.advRate)} aujourd’hui).</>
                : <>Écart faible ({Math.round(gap * 100)} pts) : l’avantage n’est pas encore converti. Revoir le placement et le trade pendant les fights « avec avantage ».</>}
          </p>
        </section>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Section title="Erreurs récurrentes">
          {report.errors.length ? (
            <ul className="space-y-3">
              {report.errors.map((e) => (
                <li key={e.id}>
                  <div className="mb-1 flex justify-between text-sm"><span className="text-zinc-200">{e.label}</span><span className="num text-zinc-400">×{e.count}</span></div>
                  <Bar value={e.count / maxErr} cls="bg-bad/80" />
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-zinc-500">Aucune erreur typée pour l’instant.</p>}
        </Section>
        <Section title="Points forts">
          {report.strengths.length ? (
            <ul className="space-y-3">
              {report.strengths.map((g) => (
                <li key={g.id}>
                  <div className="mb-1 flex justify-between text-sm"><span className="text-zinc-200">{g.label}</span><span className="num text-zinc-400">×{g.count}</span></div>
                  <Bar value={g.count / maxGood} cls="bg-good/80" />
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-zinc-500">Aucune bonne action typée pour l’instant.</p>}
        </Section>
      </div>

      {report.plan.length > 0 && (
        <section className="card p-5">
          <div className="eyebrow print-gold mb-1">Généré automatiquement</div>
          <h2 className="mb-4 text-lg font-semibold">Plan de travail</h2>
          <ol className="grid gap-3 md:grid-cols-3">
            {report.plan.map((e, i) => (
              <li key={e.id} className="rounded-xl border border-white/[0.06] bg-ink-900/60 p-4">
                <div className="flex items-center gap-2">
                  <span className="grid h-7 w-7 place-items-center rounded-full border border-gold/40 font-display text-sm font-bold text-gold-light">{i + 1}</span>
                  <span className="font-semibold text-zinc-100">{e.label}</span>
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-zinc-300">{e.drill}</p>
                <div className="mt-2 text-xs text-zinc-500">Vu {e.count} fois</div>
              </li>
            ))}
          </ol>
        </section>
      )}

      <Section title="Évolution session après session">
        <EvolutionChart data={report.evolution} />
      </Section>
    </div>
  )
}
