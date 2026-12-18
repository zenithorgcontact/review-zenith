import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { Logo } from './Logo'
import { useApp } from '../lib/app'
import { api } from '../lib/store'

const Icon = {
  sessions: <path d="M4 6h16M4 12h16M4 18h10" />,
  reports: <path d="M5 20V10M12 20V4M19 20v-7" />,
  scout: <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21zM12 12.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6" />,
  grid: <path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" />,
  roster: <path d="M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6M21 19v-1a4 4 0 0 0-3-3.9M16 4.1a3 3 0 0 1 0 5.8" />,
  live: <path d="M4 7h11a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zM17 11l5-3v8l-5-3" />,
  map: <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14" />,
  settings: <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  out: <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10" />,
}
const Svg = ({ d, className = 'h-5 w-5' }) => <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>

export default function Layout() {
  const { me, isCoach, rosterById } = useApp()
  const [menu, setMenu] = useState(false)
  const loc = useLocation()
  useEffect(() => setMenu(false), [loc.pathname])

  // Onglets principaux : barre du bas sur téléphone, en-tête sur ordinateur
  const main = [
    { to: '/sessions', label: 'Sessions', icon: Icon.sessions },
    { to: '/rapports', label: isCoach ? 'Rapports' : 'Mon rapport', icon: Icon.reports },
    { to: '/scouting', label: 'Scouting', icon: Icon.scout },
    { to: '/grille', label: 'Grille pro', icon: Icon.grid },
  ]
  // Le reste se trouve dans le menu
  const more = isCoach ? [
    { to: '/lives', label: 'Importer un live', sub: 'Découper une rediff en games', icon: Icon.live },
    { to: '/roster', label: 'Roster et comptes', sub: 'Joueurs, rôles, liens Discord', icon: Icon.roster },
    { to: '/cartes', label: 'Cartes et zones', sub: 'Images des maps, zones du scouting', icon: Icon.map },
    { to: '/reglages', label: 'Réglages', sub: 'Webhook Discord, données', icon: Icon.settings },
  ] : []
  const who = me?.roster_id ? rosterById[me.roster_id]?.name : me?.display_name
  const initial = (who || '?').trim().charAt(0).toUpperCase()
  const inMore = more.some((l) => loc.pathname.startsWith(l.to))
  const role = isCoach ? 'Coach / Admin' : 'Joueur'

  return (
    <div className="min-h-dvh bg-grain">
      <header className="no-print sticky top-0 z-40 border-b border-gold/15 bg-ink/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-8 px-4 md:px-6">
          <NavLink to="/sessions" aria-label="Accueil"><Logo /></NavLink>
          <nav className="hidden flex-1 items-center gap-1 md:flex">
            {main.map((l) => (
              <NavLink key={l.to} to={l.to}
                className={({ isActive }) => `relative px-3 py-2 text-[12px] font-bold uppercase tracking-[0.14em] transition ${isActive ? 'text-gold-light' : 'text-zinc-400 hover:text-zinc-100'}`}>
                {({ isActive }) => <>{l.label}{isActive && <span className="absolute inset-x-3 -bottom-[13px] h-0.5 bg-gold shadow-[0_0_12px_rgba(227,173,74,.9)]" />}</>}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            {api.demo && <span className="badge border-violet-zen/50 text-violet-zen">Démo</span>}
            <button onClick={() => setMenu(true)} className="flex items-center gap-3 text-left" aria-label="Ouvrir le menu">
              <span className="hidden leading-tight md:block">
                <span className="block text-right text-sm font-bold text-zinc-100">{who}</span>
                <span className="block text-right text-[10px] font-bold uppercase tracking-[0.18em] text-gold/80">{role}</span>
              </span>
              <span className="grid h-10 w-10 place-items-center rounded-full border border-gold/50 bg-gold/10 font-display text-sm font-bold text-gold-light">{initial}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="print-area mx-auto max-w-7xl px-4 pb-36 pt-6 md:px-6 md:pb-16">
        <Outlet />
      </main>

      {/* Barre d'onglets mobile : 4 onglets + Menu */}
      <nav className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-gold/20 bg-ink/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden" aria-label="Navigation principale">
        <div className="flex">
          {main.map((l) => (
            <NavLink key={l.to} to={l.to}
              className={({ isActive }) => `relative flex flex-1 flex-col items-center gap-1 pb-2.5 pt-3 text-[10px] font-bold uppercase tracking-wide ${isActive ? 'text-gold-light' : 'text-zinc-500'}`}>
              {({ isActive }) => <>
                {isActive && <span className="absolute inset-x-5 top-0 h-0.5 bg-gold shadow-[0_0_12px_rgba(227,173,74,.9)]" />}
                <Svg d={l.icon} />{l.label}
              </>}
            </NavLink>
          ))}
          <button onClick={() => setMenu(true)} className={`relative flex flex-1 flex-col items-center gap-1 pb-2.5 pt-3 text-[10px] font-bold uppercase tracking-wide ${inMore ? 'text-gold-light' : 'text-zinc-500'}`}>
            {inMore && <span className="absolute inset-x-5 top-0 h-0.5 bg-gold" />}
            <Svg d={Icon.menu} />Menu
          </button>
        </div>
      </nav>

      {menu && (
        <div className="no-print fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm" onClick={() => setMenu(false)} role="dialog" aria-modal="true" aria-label="Menu">
          <div className="flex h-full w-[88%] max-w-sm flex-col overflow-y-auto border-l border-gold/25 bg-ink-850 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]" onClick={(e) => e.stopPropagation()}>
            <div className="mb-6 flex items-center justify-between">
              <Logo />
              <button onClick={() => setMenu(false)} className="grid h-10 w-10 place-items-center text-2xl text-zinc-400 hover:text-gold-light" aria-label="Fermer le menu">×</button>
            </div>
            <div className="card mb-5 flex items-center gap-3 p-4">
              <span className="grid h-11 w-11 place-items-center rounded-full border border-gold/50 bg-gold/10 font-display font-bold text-gold-light">{initial}</span>
              <div>
                <div className="font-bold text-zinc-100">{who}</div>
                <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-gold/80">{role}</div>
              </div>
            </div>
            {more.length > 0 && <div className="label px-3">Gestion</div>}
            <div className="space-y-1">
              {more.map((l) => (
                <NavLink key={l.to} to={l.to}
                  className={({ isActive }) => `flex items-center gap-3 rounded-md px-3 py-3 ${isActive ? 'bg-gold/10 text-gold-light' : 'text-zinc-200 hover:bg-white/[0.04]'}`}>
                  <span className="text-gold"><Svg d={l.icon} /></span>
                  <span>
                    <span className="block text-sm font-bold">{l.label}</span>
                    <span className="block text-xs text-zinc-500">{l.sub}</span>
                  </span>
                </NavLink>
              ))}
            </div>
            <button onClick={() => api.signOut()} className="mt-auto flex items-center gap-3 rounded-md px-3 py-3 text-sm font-bold text-zinc-400 hover:text-bad">
              <Svg d={Icon.out} /> Déconnexion
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
