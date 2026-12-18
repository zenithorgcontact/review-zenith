import { useEffect, useState } from 'react'
import { api } from '../lib/store'
import { useApp } from '../lib/app'
import { PageHeader, Section } from '../components/ui'
import { postWebhook } from '../lib/discord'

export default function Settings() {
  const { toast, ask } = useApp()
  const [hook, setHook] = useState('')
  useEffect(() => { api.getSetting('discord_webhook').then(setHook) }, [])

  async function save(e) {
    e.preventDefault()
    await api.setSetting('discord_webhook', hook.trim()); toast('Webhook enregistré')
  }
  async function test() {
    try { await postWebhook(hook.trim(), '🌀 **ZENITH — Salle de review** est connectée à ce salon.'); toast('Message de test envoyé') }
    catch (e) { toast(e.message, 'err') }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader eyebrow="Administration" title="Réglages" />
      <Section title="Webhook Discord (optionnel)">
        <p className="mb-4 text-sm text-zinc-400">Sur Discord : Paramètres du salon → Intégrations → Webhooks → Nouveau webhook → Copier l’URL. Les boutons « Poster sur Discord » apparaîtront sur les sessions et les rapports.</p>
        <form onSubmit={save} className="space-y-3">
          <input className="input" value={hook} onChange={(e) => setHook(e.target.value)} placeholder="https://discord.com/api/webhooks/…" />
          <div className="flex flex-wrap gap-2">
            <button className="btn-gold">Enregistrer</button>
            <button type="button" className="btn-ghost" disabled={!hook} onClick={test}>Envoyer un test</button>
          </div>
        </form>
      </Section>
      {api.demo && (
        <Section title="Mode démo">
          <p className="mb-4 text-sm text-zinc-400">Les données sont stockées dans ce navigateur. Configure Supabase (voir README) pour partager la salle avec toute l’équipe.</p>
          <button className="btn-danger" onClick={async () => { if (await ask('Effacer toutes les données de démo ?')) { api.resetDemo(); location.reload() } }}>Réinitialiser les données de démo</button>
        </Section>
      )}
    </div>
  )
}
