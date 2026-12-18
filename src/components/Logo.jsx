// Logo officiel ZENITH (spirale dorée avec étoile), fond transparent.
import logo from '../assets/logo.png'

export function LogoMark({ size = 36, className = '' }) {
  return <img src={logo} width={size} height={size} alt="" className={className} draggable="false" />
}

export function Logo({ compact = false }) {
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark size={compact ? 34 : 42} />
      <div className="leading-none">
        <div className="text-gold-grad font-display text-[17px] font-black tracking-[0.08em]">ZENITH</div>
        {!compact && <div className="mt-1.5 text-[9px] font-semibold uppercase tracking-[0.32em] text-zinc-400">Salle de review</div>}
      </div>
    </div>
  )
}
