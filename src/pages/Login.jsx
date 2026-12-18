import { useEffect, useState } from 'react'
import { api } from '../lib/store'
import { LogoMark } from '../components/Logo'

const DiscordIcon = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true"><path d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.6 1.3a18.4 18.4 0 0 0-5.5 0L8.6 3a19.7 19.7 0 0 0-4.9 1.5C.6 9.1-.3 13.6.1 18a19.9 19.9 0 0 0 6 3l1.3-2a12.9 12.9 0 0 1-2-1l.5-.4a14.2 14.2 0 0 0 12.2 0l.5.4c-.6.4-1.3.7-2 1l1.3 2a19.8 19.8 0 0 0 6-3c.5-5.1-.8-9.6-3.6-13.6zM8 15.3c-1.2 0-2.2-1.1-2.2-2.4S6.8 10.5 8 10.5s2.2 1.1 2.2 2.4-1 2.4-2.2 2.4zm8 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4z" /></svg>
)

const TwitchIcon = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true"><path d="M4.3 2 3 5.4v13.8h4.7V22h2.6l2.6-2.8h3.9L22 14V2H4.3zm15.9 11.1-2.9 3h-4.7l-2.6 2.7v-2.7H6V3.9h14.2v9.2zM16.8 7.4h-1.7v5h1.7v-5zm-4.7 0h-1.7v5h1.7v-5z" /></svg>
)

function Shell({ children }) {
  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden bg-grain px-4 py-10">
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[520px] -translate-x-1/2 rounded-full bg-gold/10 blur-3xl" />
      <div className="relative w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <LogoMark size={140} className="drop-shadow-[0_0_30px_rgba(227,173,74,.35)]" />
          <h1 className="text-gold-grad -mt-2 text-4xl font-black tracking-[0.06em]">ZENITH</h1>
          <p className="mt-1 text-xs uppercase tracking-[0.4em] text-zinc-500">Salle de review</p>
          <p className="mt-5 max-w-sm text-sm text-zinc-400">Analyse des VOD Warzone. On travaille le game sense et le mental — pas la visée.</p>
        </div>
        {children}
      </div>
    </div>
  )
}

function DemoLogin() {
  const [roster, setRoster] = useState([])
  useEffect(() => { api.roster().then(setRoster) }, [])
  return (
    <Shell>
      <div className="card p-6">
        <div className="eyebrow mb-1">Mode démo</div>
        <p className="mb-5 text-sm text-zinc-400">Supabase n’est pas configuré : les données restent dans ce navigateur. Choisis un profil pour explorer.</p>
        <button className="btn-gold w-full" onClick={() => api.demoLogin({ id: 'demo-coach', role: 'coach', display_name: 'Coach ZENITH', roster_id: null })}>
          Entrer comme Coach / Admin
        </button>
        <div className="my-5 flex items-center gap-3 text-[11px] uppercase tracking-widest text-zinc-600"><div className="h-px flex-1 bg-white/10" />ou comme joueur<div className="h-px flex-1 bg-white/10" /></div>
        <div className="grid grid-cols-3 gap-2">
          {roster.map((r) => (
            <button key={r.id} className="btn-ghost !px-1 normal-case !tracking-normal text-[13px]" onClick={() => api.demoLogin({ id: 'demo-' + r.id, role: 'player', display_name: r.name, roster_id: r.id })}>{r.name}</button>
          ))}
        </div>
      </div>
    </Shell>
  )
}

export default function Login() {
  const [mode, setMode] = useState('login') // login | signup | magic
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)

  if (api.demo) return <DemoLogin />

  async function submit(e) {
    e.preventDefault(); setBusy(true); setMsg(null)
    try {
      if (mode === 'login') await api.signInEmail(email, password)
      else if (mode === 'signup') { await api.signUpEmail(email, password); setMsg({ ok: true, text: 'Compte créé. Vérifie ta boîte mail pour confirmer, puis connecte-toi.' }) }
      else { await api.magicLink(email); setMsg({ ok: true, text: 'Lien de connexion envoyé. Ouvre-le depuis ta boîte mail.' }) }
    } catch (err) { setMsg({ ok: false, text: err.message }) }
    setBusy(false)
  }

  return (
    <Shell>
      <div className="card p-6">
        <button className="btn w-full bg-[#5865F2] text-white hover:brightness-110" onClick={() => api.signInDiscord().catch((e) => setMsg({ ok: false, text: e.message }))}>
          <DiscordIcon /> Continuer avec Discord
        </button>
        <button className="btn mt-2.5 w-full bg-[#9146FF] text-white hover:brightness-110" onClick={() => api.signInTwitch().catch((e) => setMsg({ ok: false, text: e.message }))}>
          <TwitchIcon /> Continuer avec Twitch
        </button>
        <div className="my-5 flex items-center gap-3 text-[11px] uppercase tracking-widest text-zinc-600"><div className="h-px flex-1 bg-white/10" />ou par email<div className="h-px flex-1 bg-white/10" /></div>
        <form onSubmit={submit} className="space-y-3">
          <div>
            <label className="label" htmlFor="email">Email</label>
            <input id="email" type="email" required autoComplete="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="toi@exemple.fr" />
          </div>
          {mode !== 'magic' && (
            <div>
              <label className="label" htmlFor="pw">Mot de passe</label>
              <input id="pw" type="password" required minLength={6} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} className="input" value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
          )}
          <button className="btn-gold w-full" disabled={busy}>
            {mode === 'login' ? 'Se connecter' : mode === 'signup' ? 'Créer mon compte' : 'Recevoir un lien magique'}
          </button>
        </form>
        {msg && <p className={`mt-4 rounded-lg border px-3 py-2 text-sm ${msg.ok ? 'border-gold/30 text-gold-light' : 'border-bad/30 text-red-300'}`}>{msg.text}</p>}
        <div className="mt-5 flex flex-wrap justify-center gap-x-4 gap-y-2 text-xs text-zinc-500">
          {mode !== 'login' && <button className="hover:text-gold-light" onClick={() => setMode('login')}>J’ai déjà un compte</button>}
          {mode !== 'signup' && <button className="hover:text-gold-light" onClick={() => setMode('signup')}>Créer un compte</button>}
          {mode !== 'magic' && <button className="hover:text-gold-light" onClick={() => setMode('magic')}>Connexion sans mot de passe</button>}
        </div>
      </div>
      <p className="mt-4 text-center text-xs text-zinc-600">Ton compte est lié automatiquement au roster via ton pseudo Discord ou Twitch.</p>
    </Shell>
  )
}
