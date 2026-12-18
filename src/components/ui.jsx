import { VERDICT, PILLARS } from '../lib/constants'
import { cx, pct } from '../lib/utils'

export function PageHeader({ eyebrow, title, sub, actions }) {
  return (
    <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        {eyebrow && <div className="eyebrow print-gold mb-2">{eyebrow}</div>}
        <h1 className="text-[22px] leading-tight md:text-3xl">{title}</h1>
        {sub && <div className="mt-1.5 text-sm text-zinc-400">{sub}</div>}
      </div>
      {actions && <div className="page-actions no-print flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

export function Toggle({ on, onClick, children, className }) {
  return <button type="button" onClick={onClick} className={cx(on ? 'chip-on' : 'chip-off', className)} aria-pressed={on}>{children}</button>
}

export function MultiPick({ options, value, onChange, getId = (o) => o.id, getLabel = (o) => o.label }) {
  const set = new Set(value)
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const id = getId(o)
        return <Toggle key={id} on={set.has(id)} onClick={() => onChange(set.has(id) ? value.filter((x) => x !== id) : [...value, id])}>{getLabel(o)}</Toggle>
      })}
    </div>
  )
}

export function VerdictBadge({ v }) {
  const d = VERDICT[v]
  if (!d) return null
  return <span className={cx('badge', d.cls)}><span aria-hidden>{d.icon}</span>{d.short}</span>
}

export function Stat({ label, value, sub, accent }) {
  return (
    <div className={cx('p-4', accent ? 'card-gold' : 'card')}>
      <div className="label !mb-1">{label}</div>
      <div className={cx('num font-display text-2xl font-bold md:text-3xl', accent ? 'text-gold-light print-gold' : 'text-zinc-50')}>{value}</div>
      {sub && <div className="mt-1 text-xs text-zinc-500">{sub}</div>}
    </div>
  )
}

// Barres horizontales des 5 piliers (score = % de bonnes actions).
export function PillarBars({ pillars }) {
  return (
    <div className="space-y-3.5">
      {PILLARS.map((p) => {
        const s = pillars[p.id]
        return (
          <div key={p.id}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
              <span className="flex items-center gap-2 font-medium text-zinc-200">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: p.color }} />{p.label}
              </span>
              <span className="num text-zinc-400"><b className="text-zinc-100">{pct(s.score)}</b> <span className="text-xs">· {s.good}✓ {s.error}✕</span></span>
            </div>
            <div className="bar-track h-2 overflow-hidden rounded-full bg-white/[0.06]">
              <div className="h-full rounded-full transition-all" style={{ width: `${(s.score ?? 0) * 100}%`, background: p.color }} />
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function Empty({ title, children }) {
  return (
    <div className="card flex flex-col items-center px-6 py-14 text-center">
      <div className="mb-3 text-3xl text-gold/60">✦</div>
      <div className="font-display text-lg text-zinc-100">{title}</div>
      {children && <div className="mt-2 max-w-md text-sm text-zinc-400">{children}</div>}
    </div>
  )
}

export function Section({ title, right, children, className }) {
  return (
    <section className={cx('card p-5', className)}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold uppercase tracking-[0.14em] text-zinc-300">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  )
}
