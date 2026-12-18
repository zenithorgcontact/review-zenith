import { NavLink, Outlet } from 'react-router-dom'
import { Logo } from './Logo'
import { useApp } from '../lib/app'
import { api } from '../lib/store'

const Icon = {
  sessions: <path d="M4 6h16M4 12h16M4 18h10" />,
  reports: <path d="M5 20V10M12 20V4M19 20v-7" />,
  scout: <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21zM12 12.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6" />,
  grid: <path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" />,
  roster: <path d="M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6M21 19v-1a4 4 0 0 0-3-3.9M16 4.1a3 3 0 0 1 0 5.8" />,
  settings: <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />,
}
const Svg = ({ d }) => <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{d}</svg>

export default function Layout() {
  const { me, isCoach, rosterById } = useApp()
  const links = [
    { to: '/sessions', label: 'Sessions', icon: Icon.sessions },
    { to: '/rapports', label: isCoach ? 'Rapports' : 'Mon rapport', icon: Icon.reports },
    { to: '/scouting', label: 'Scouting', icon: Icon.scout },
    { to: '/grille', label: 'Grille pro', icon: Icon.grid },
    ...(isCoach ? [{ to: '/roster', label: 'Roster', icon: Icon.roster }, { to: '/reglages', label: 'Réglages', icon: Icon.settings, desktopOnly: true }] : []),
  ]
  const who = me?.roster_id ? rosterById[me.roster_id]?.name : me?.display_name

  return (
    <div className="min-h-dvh bg-grain">
      <header className="no-print sticky top-0 z-40 border-b border-white/[0.06] bg-ink/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 md:px-6">
          <NavLink to="/sessions"><Logo /></NavLink>
          <nav className="hidden flex-1 items-center gap-1 md:flex">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to}
                className={({ isActive }) => `rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? 'bg-gold/10 text-gold-light' : 'text-zinc-400 hover:text-zinc-100'}`}>
                {l.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            {api.demo && <span className="badge hidden border-violet-zen/40 text-violet-zen sm:inline-flex">Démo</span>}
            <div className="hidden text-right leading-tight sm:block">
              <div className="text-sm font-semibold text-zinc-100">{who}</div>
              <div className="text-[11px] uppercase tracking-wider text-gold/80">{isCoach ? 'Coach / Admin' : 'Joueur'}</div>
            </div>
            {isCoach && <NavLink to="/reglages" className="rounded-lg p-2 text-zinc-400 hover:text-gold-light md:hidden" aria-label="Réglages"><Svg d={Icon.settings} /></NavLink>}
            <button className="btn-ghost !px-3 !py-2 text-xs" onClick={() => api.signOut()}>Déconnexion</button>
          </div>
        </div>
      </header>

      <main className="print-area mx-auto max-w-7xl px-4 pb-28 pt-6 md:px-6 md:pb-16">
        <Outlet />
      </main>

      {/* Barre d'onglets mobile */}
      <nav className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.06] bg-ink/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden">
        <div className="flex">
          {links.filter((l) => !l.desktopOnly).map((l) => (
            <NavLink key={l.to} to={l.to}
              className={({ isActive }) => `flex flex-1 flex-col items-center gap-1 py-2.5 text-[10px] font-medium ${isActive ? 'text-gold-light' : 'text-zinc-500'}`}>
              <Svg d={l.icon} />
              {l.label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}
