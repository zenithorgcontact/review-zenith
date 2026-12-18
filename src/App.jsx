import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppProvider, useApp } from './lib/app'
import Layout from './components/Layout'
import { LogoMark } from './components/Logo'
import Login from './pages/Login'
import Sessions from './pages/Sessions'
import SessionForm from './pages/SessionForm'
import SessionView from './pages/SessionView'
import Reports from './pages/Reports'
import PlayerReport from './pages/PlayerReport'
import TeamReport from './pages/TeamReport'
import Grille from './pages/Grille'
import Roster from './pages/Roster'
import Settings from './pages/Settings'
import Lives from './pages/Lives'
import Scouting from './pages/Scouting'
import Cartes from './pages/Cartes'

function Gate() {
  const { me, isCoach } = useApp()
  if (me === undefined) {
    return <div className="grid min-h-dvh place-items-center"><LogoMark size={56} className="animate-pulse" /></div>
  }
  if (!me) return <Login />
  const coachOnly = (el) => (isCoach ? el : <Navigate to="/sessions" replace />)
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/sessions" element={<Sessions />} />
        <Route path="/sessions/nouvelle" element={coachOnly(<SessionForm />)} />
        <Route path="/sessions/:id" element={<SessionView />} />
        <Route path="/sessions/:id/modifier" element={coachOnly(<SessionForm />)} />
        <Route path="/rapports" element={<Reports />} />
        <Route path="/rapports/equipe" element={coachOnly(<TeamReport />)} />
        <Route path="/rapports/:rosterId" element={<PlayerReport />} />
        <Route path="/grille" element={<Grille />} />
        <Route path="/scouting" element={<Scouting />} />
        <Route path="/lives" element={coachOnly(<Lives />)} />
        <Route path="/cartes" element={coachOnly(<Cartes />)} />
        <Route path="/roster" element={coachOnly(<Roster />)} />
        <Route path="/reglages" element={coachOnly(<Settings />)} />
        <Route path="*" element={<Navigate to="/sessions" replace />} />
      </Route>
    </Routes>
  )
}

export default function App() {
  return (
    <HashRouter>
      <AppProvider>
        <Gate />
      </AppProvider>
    </HashRouter>
  )
}
