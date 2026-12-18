// Logo ZENITH : spirale / galaxie à deux bras avec une étoile au centre.
export function LogoMark({ size = 36, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="zg" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#f0d27a" stopOpacity=".45" />
          <stop offset="100%" stopColor="#f0d27a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="zl" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f0d27a" />
          <stop offset="100%" stopColor="#a8862a" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="16" fill="url(#zg)" />
      <g fill="none" stroke="url(#zl)" strokeLinecap="round">
        <path strokeWidth="3" d="M32 32c0-5 5-8 9-5s3 11-4 13-15-3-15-11 9-15 18-13 15 11 12 20" />
        <path strokeWidth="2.4" opacity=".55" d="M32 32c0 5-5 8-9 5s-3-11 4-13 15 3 15 11-9 15-18 13-15-11-12-20" />
      </g>
      <circle cx="51" cy="14" r="1.2" fill="#9b6bff" />
      <circle cx="12" cy="49" r="1" fill="#f0d27a" opacity=".7" />
      <path d="M32 25.5l1.9 4.6 4.6 1.9-4.6 1.9L32 38.5l-1.9-4.6-4.6-1.9 4.6-1.9z" fill="#fff6d6" />
    </svg>
  )
}

export function Logo({ compact = false }) {
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark size={compact ? 30 : 38} />
      <div className="leading-none">
        <div className="font-display text-[17px] font-bold tracking-[0.32em] text-gold-light">ZENITH</div>
        {!compact && <div className="mt-1 text-[10px] uppercase tracking-[0.3em] text-zinc-500">Salle de review</div>}
      </div>
    </div>
  )
}
