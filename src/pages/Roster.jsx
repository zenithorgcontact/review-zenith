import { useEffect, useState } from 'react'
import { api } from '../lib/store'
import { useApp } from '../lib/app'
import { PageHeader, Section } from '../components/ui'

function RosterRow({ r, onSaved }) {
  const { toast, ask } = useApp()
  const [v, setV] = useState(r)
  const dirty = v.name !== r.name || (v.discord || '') !== (r.discord || '') || (v.twitch || '') !== (r.twitch || '') || (v.email || '') !== (r.email || '') || v.active !== r.active
  async function save() { await api.saveRoster({ id: r.id, name: v.name, discord: v.discord, twitch: v.twitch || null, email: v.email || null, active: v.active }); toast('Joueur mis à jour'); onSaved() }
  async function del() { if (await ask(`Retirer ${r.name} du roster ? Ses tags restent mais ne seront plus rattachés à un nom.`)) { await api.deleteRoster(r.id); onSaved() } }
  return (
    <div className="grid grid-cols-2 items-center gap-2 border-t border-white/[0.06] py-3 md:grid-cols-[1fr_1fr_1fr_1.3fr_auto_auto]">
      <input className="input" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} aria-label="Pseudo" />
      <input className="input" value={v.discord || ''} onChange={(e) => setV({ ...v, discord: e.target.value })} placeholder="Discord" aria-label="Discord" />
      <input className="input" value={v.twitch || ''} onChange={(e) => setV({ ...v, twitch: e.target.value })} placeholder="Twitch" aria-label="Twitch" />
      <input className="input" value={v.email || ''} onChange={(e) => setV({ ...v, email: e.target.value })} placeholder="Email (optionnel)" aria-label="Email" />
      <label className="flex items-center gap-2 text-sm text-zinc-400"><input type="checkbox" className="h-4 w-4 accent-[#e3ad4a]" checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} />Actif</label>
      <div className="flex justify-end gap-2">
        <button className="btn-gold !px-3 !py-2" disabled={!dirty || !v.name.trim()} onClick={save}>OK</button>
        <button className="btn-danger !px-3 !py-2" onClick={del} aria-label={`Retirer ${r.name}`}>✕</button>
      </div>
    </div>
  )
}

export default function Roster() {
  const { roster, refreshRoster, toast, me, reloadMe } = useApp()
  const [n, setN] = useState({ name: '', discord: '', twitch: '', email: '' })
  const [accounts, setAccounts] = useState([])
  const loadAccounts = () => api.accounts().then(setAccounts).catch(() => {})
  useEffect(() => { if (!api.demo) loadAccounts() }, [])

  async function add(e) {
    e.preventDefault()
    await api.saveRoster({ name: n.name.trim(), discord: n.discord.trim(), twitch: n.twitch.trim() || null, email: n.email.trim() || null, active: true })
    setN({ name: '', discord: '', twitch: '', email: '' }); refreshRoster(); toast('Joueur ajouté')
  }
  async function saveAccount(a, patch) {
    try { await api.saveAccount({ ...a, ...patch }); loadAccounts(); if (a.id === me.id) reloadMe(); toast('Compte mis à jour') }
    catch (e) { toast(e.message, 'err') }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <PageHeader eyebrow="Administration" title="Roster" sub="Les comptes se lient automatiquement à un joueur via son pseudo Discord, son pseudo Twitch ou son email." />
      <Section title={`Joueurs (${roster.length})`}>
        <div className="hidden grid-cols-[1fr_1fr_1fr_1.3fr_auto_auto] gap-2 pb-2 text-[11px] uppercase tracking-wider text-zinc-500 md:grid"><span>Pseudo</span><span>Discord</span><span>Twitch</span><span>Email</span><span /><span /></div>
        {roster.map((r) => <RosterRow key={r.id + r.name + r.discord + r.twitch + r.active} r={r} onSaved={refreshRoster} />)}
        <form onSubmit={add} className="mt-2 grid grid-cols-2 gap-2 border-t border-gold/20 pt-4 md:grid-cols-[1fr_1fr_1fr_1.3fr_auto]">
          <input className="input" required placeholder="Nouveau pseudo" value={n.name} onChange={(e) => setN({ ...n, name: e.target.value })} />
          <input className="input" placeholder="Discord" value={n.discord} onChange={(e) => setN({ ...n, discord: e.target.value })} />
          <input className="input" placeholder="Twitch" value={n.twitch} onChange={(e) => setN({ ...n, twitch: e.target.value })} />
          <input className="input" placeholder="Email (optionnel)" value={n.email} onChange={(e) => setN({ ...n, email: e.target.value })} />
          <button className="btn-gold col-span-2 md:col-span-1">+ Ajouter</button>
        </form>
      </Section>

      <Section title="Comptes connectés & rôles">
        {api.demo ? <p className="text-sm text-zinc-500">En mode démo, les comptes sont simulés depuis l’écran de connexion.</p> : (
          <div className="space-y-2">
            {accounts.map((a) => (
              <div key={a.id} className="flex flex-col gap-2 rounded-xl border border-white/[0.06] p-3 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1"><div className="truncate font-medium text-zinc-100">{a.display_name || a.id.slice(0, 8)}</div><div className="text-xs text-zinc-500">{a.id === me.id ? 'Toi' : 'Compte'}</div></div>
                <select className="input sm:w-44" value={a.roster_id || ''} onChange={(e) => saveAccount(a, { roster_id: e.target.value || null })} aria-label="Joueur lié">
                  <option value="">— Non lié —</option>{roster.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
                <select className="input sm:w-44" value={a.role} onChange={(e) => saveAccount(a, { role: e.target.value })} aria-label="Rôle" disabled={a.id === me.id}>
                  <option value="player">Joueur</option><option value="coach">Coach / Admin</option>
                </select>
              </div>
            ))}
            {!accounts.length && <p className="text-sm text-zinc-500">Aucun compte pour l’instant.</p>}
          </div>
        )}
      </Section>
    </div>
  )
}
