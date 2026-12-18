import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../lib/store'
import { useApp } from '../lib/app'
import { CATEGORIES, VERDICTS } from '../lib/constants'
import { PageHeader, Toggle, Empty } from '../components/ui'
import VodPlayer from '../components/VodPlayer'
import TagForm, { emptyTag } from '../components/TagForm'
import TagItem from '../components/TagItem'
import TrackMap from '../components/TrackMap'
import { fmtDate, copyText, cx } from '../lib/utils'
import { sessionSummary, postWebhook } from '../lib/discord'

export default function SessionView() {
  const { id } = useParams()
  const nav = useNavigate()
  const { isCoach, rosterById, toast, ask } = useApp()
  const [session, setSession] = useState(undefined)
  const [tags, setTags] = useState([])
  const [editing, setEditing] = useState(null) // tag en cours (nouveau ou existant)
  const [fPlayer, setFPlayer] = useState('')
  const [fCats, setFCats] = useState([])
  const [fVerdicts, setFVerdicts] = useState([])
  const [webhook, setWebhook] = useState('')
  const player = useRef(null)

  const loadTags = useCallback(() => api.tags(id).then(setTags), [id])
  useEffect(() => {
    api.session(id).then((s) => setSession(s || null)).catch(() => setSession(null))
    loadTags()
    if (isCoach) api.getSetting('discord_webhook').then(setWebhook).catch(() => {})
  }, [id, loadTags, isCoach])

  // Analyse automatique en cours : on rafraîchit toutes les 5 s.
  const analysing = ['queued', 'running'].includes(session?.analysis_status)
  useEffect(() => {
    if (!analysing) return
    const timer = setInterval(() => {
      api.session(id).then((s) => { setSession(s); if (s?.analysis_status === 'done') loadTags() })
    }, 5000)
    return () => clearInterval(timer)
  }, [analysing, id, loadTags])

  async function launchAnalysis() {
    try { await api.requestAnalysis(id); setSession(await api.session(id)); toast('Analyse demandée') }
    catch (e) { toast(e.message, 'err') }
  }

  const players = useMemo(() => (session?.player_ids || []).map((pid) => rosterById[pid]).filter(Boolean), [session, rosterById])

  const tagNow = useCallback(() => {
    const ts = player.current?.getTime() ?? 0
    setEditing(emptyTag(ts))
  }, [])

  // Raccourci clavier « T » pour taguer.
  useEffect(() => {
    if (!isCoach) return
    const onKey = (e) => {
      if (e.key.toLowerCase() !== 't' || e.metaKey || e.ctrlKey || editing) return
      if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) return
      e.preventDefault(); tagNow()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isCoach, editing, tagNow])

  const filtered = tags.filter((t) =>
    (!fPlayer || (fPlayer === 'team' ? t.is_team || !t.player_ids.length : t.player_ids.includes(fPlayer))) &&
    (!fCats.length || fCats.includes(t.category)) &&
    (!fVerdicts.length || fVerdicts.includes(t.verdict)))

  async function saveTag(t) {
    try {
      await api.saveTag({ ...t, session_id: id })
      toast(t.id ? 'Tag mis à jour' : 'Tag ajouté')
      setEditing(null); loadTags()
    } catch (e) { toast(e.message, 'err') }
  }
  async function deleteTag() {
    if (!await ask('Supprimer ce tag ?')) return
    await api.deleteTag(editing.id); setEditing(null); loadTags(); toast('Tag supprimé')
  }
  async function deleteSession() {
    if (!await ask('Supprimer la session et tous ses tags ?')) return
    await api.deleteSession(id); toast('Session supprimée'); nav('/sessions')
  }
  async function copyDiscord() {
    const ok = await copyText(sessionSummary(session, filtered, rosterById))
    toast(ok ? 'Résumé copié — colle-le dans Discord' : 'Copie impossible', ok ? 'ok' : 'err')
  }
  async function sendDiscord() {
    try { await postWebhook(webhook, sessionSummary(session, tags, rosterById)); toast('Résumé posté sur Discord') }
    catch (e) { toast(e.message, 'err') }
  }

  if (session === undefined) return <div className="text-sm text-zinc-500">Chargement…</div>
  if (session === null) return <Empty title="Session introuvable">Elle a peut-être été supprimée, ou tu n’y apparais pas.</Empty>

  const counts = { error: 0, good: 0, key: 0, todo: 0 }
  tags.forEach((t) => counts[t.verdict]++)

  return (
    <>
      <PageHeader
        eyebrow={`${fmtDate(session.played_at)} · ${session.map} · ${session.mode}`}
        title={session.title}
        sub={<span>{session.placement ? <b className="text-gold-light">Top {session.placement}</b> : 'Top —'} · {players.map((p) => p.name).join(' · ')}</span>}
        actions={<>
          <button className="btn-ghost" onClick={copyDiscord}><span className="md:hidden">Discord</span><span className="hidden md:inline">Copier pour Discord</span></button>
          {isCoach && webhook && <button className="btn-ghost" onClick={sendDiscord}>Poster sur Discord</button>}
          {isCoach && <Link className="btn-ghost" to={`/sessions/${id}/modifier`}>Modifier</Link>}
          {isCoach && <button className="btn-danger hidden md:inline-flex" onClick={deleteSession}>Supprimer</button>}
        </>}
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
        {/* Colonne gauche : lecteur + timeline */}
        <div className="min-w-0 space-y-5">
          <div>
            <VodPlayer ref={player} url={session.vod_url} startAt={session.vod_start} />
            {isCoach && (
              <>
              {/* Téléphone : bouton flottant toujours accessible au-dessus des onglets */}
              <button className="btn-gold fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 z-30 px-5 py-3.5 shadow-[0_10px_30px_-6px_rgba(227,173,74,.7)] md:hidden" onClick={tagNow} aria-label="Taguer maintenant">
                <span className="text-base leading-none">✦</span> Taguer
              </button>
              <div className="mt-3 hidden items-center gap-3 md:flex">
                <button className="btn-gold px-8 py-3" onClick={tagNow}>
                  <span className="text-lg leading-none">✦</span> Taguer maintenant
                </button>
                <span className="text-xs text-zinc-500">Raccourci : touche <kbd className="rounded border border-white/15 px-1.5 py-0.5 text-zinc-300">T</kbd></span>
              </div>
              </>
            )}
          </div>

          {(session.analysis_status || (isCoach && session.vod_start != null)) && (
            <div className={cx('card flex flex-wrap items-center gap-3 p-4', session.analysis_status === 'error' && 'border-bad/40')}>
              <div className="min-w-0 flex-1">
                <div className="eyebrow mb-1">Analyse automatique</div>
                <div className="text-sm text-zinc-300">
                  {session.analysis_status === 'done' ? (session.analysis_message || 'Terminée')
                    : session.analysis_status === 'error' ? session.analysis_message
                      : analysing ? `${session.analysis_message || 'En cours…'} ${session.analysis_progress ? `(${session.analysis_progress} %)` : ''}`
                        : 'Repère les fights, morts, gaz et réas, trace les déplacements et crée l’affiche de la game.'}
                </div>
                {analysing && <div className="bar-track mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.06]"><div className="h-full rounded-full bg-gold transition-all" style={{ width: `${session.analysis_progress || 3}%` }} /></div>}
              </div>
              {isCoach && !analysing && <button className="btn-ghost" onClick={launchAnalysis}>{session.analysis_status ? 'Relancer' : 'Lancer l’analyse'}</button>}
            </div>
          )}

          <TrackMap session={session} tags={tags} onSeek={(t) => { player.current?.seek(t); window.scrollTo({ top: 0, behavior: 'smooth' }) }} />

          {session.notes && <p className="card p-4 text-sm text-zinc-400">{session.notes}</p>}

          {/* Filtres */}
          <div className="card space-y-3 p-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm uppercase tracking-[0.1em] text-zinc-200">Timeline</h2>
              <div className="flex gap-3 text-xs">
                <span className="text-good">✓ {counts.good}</span><span className="text-bad">✕ {counts.error}</span><span className="text-violet-zen">★ {counts.key}</span>
              </div>
            </div>
            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 scrollbar-none">
              <Toggle on={!fPlayer} onClick={() => setFPlayer('')}>Tous</Toggle>
              <Toggle on={fPlayer === 'team'} onClick={() => setFPlayer('team')}>Équipe</Toggle>
              {players.map((p) => <Toggle key={p.id} on={fPlayer === p.id} onClick={() => setFPlayer(fPlayer === p.id ? '' : p.id)}>{p.name}</Toggle>)}
            </div>
            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 scrollbar-none">
              {VERDICTS.map((v) => <Toggle key={v.id} on={fVerdicts.includes(v.id)} onClick={() => setFVerdicts(fVerdicts.includes(v.id) ? fVerdicts.filter((x) => x !== v.id) : [...fVerdicts, v.id])}>{v.icon} {v.short}</Toggle>)}
              <span className="mx-1 w-px shrink-0 bg-white/10" />
              {CATEGORIES.map((c) => <Toggle key={c.id} className="whitespace-nowrap" on={fCats.includes(c.id)} onClick={() => setFCats(fCats.includes(c.id) ? fCats.filter((x) => x !== c.id) : [...fCats, c.id])}>{c.label}</Toggle>)}
            </div>
          </div>

          {/* Bande chronologique */}
          {tags.length > 0 && (
            <div className="relative h-8 rounded-lg border border-white/[0.06] bg-ink-900" aria-hidden="true">
              {(() => {
                const max = Math.max(...tags.map((t) => t.ts), 1)
                return filtered.map((t) => (
                  <button key={t.id} onClick={() => player.current?.seek(t.ts)} tabIndex={-1}
                    className={cx('absolute top-1.5 h-5 w-1.5 -translate-x-1/2 rounded-full transition hover:scale-y-125', t.verdict === 'error' ? 'bg-bad' : t.verdict === 'good' ? 'bg-good' : 'bg-violet-zen')}
                    style={{ left: `${2 + (t.ts / max) * 96}%` }} />
                ))
              })()}
            </div>
          )}

          <div className="space-y-2.5">
            {filtered.length ? filtered.map((t) => (
              <TagItem key={t.id} t={t} rosterById={rosterById}
                onSeek={() => { player.current?.seek(t.ts); window.matchMedia('(max-width: 1023px)').matches && window.scrollTo({ top: 0, behavior: 'smooth' }) }}
                onEdit={isCoach ? () => setEditing({ ...t }) : null} />
            )) : (
              <Empty title={tags.length ? 'Aucun tag avec ces filtres' : 'Aucun tag pour l’instant'}>
                {isCoach && !tags.length && 'Lance la VOD et clique sur « Taguer maintenant » à chaque action importante.'}
              </Empty>
            )}
          </div>
          {isCoach && <button className="w-full py-4 text-xs font-bold uppercase tracking-[0.14em] text-bad/80 md:hidden" onClick={deleteSession}>Supprimer la session</button>}
        </div>

        {/* Colonne droite : formulaire de tag (panneau sur desktop, feuille plein écran sur mobile) */}
        <aside className="lg:block">
          {editing ? (
            <div className="fixed inset-0 z-50 flex items-end bg-black/70 backdrop-blur-sm lg:static lg:z-auto lg:block lg:bg-transparent lg:backdrop-blur-none">
              <div className="max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl border border-gold/25 bg-ink-800 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:rounded-2xl">
                <div className="mb-4 flex items-center justify-between">
                  <div className="eyebrow">{editing.id ? 'Modifier le tag' : 'Nouveau tag'}</div>
                  <button className="rounded-lg p-1.5 text-zinc-500 hover:text-zinc-200" onClick={() => setEditing(null)} aria-label="Fermer">✕</button>
                </div>
                <TagForm key={editing.id || 'new-' + editing.ts} initial={editing} players={players}
                  getTime={() => player.current?.getTime()} onSave={saveTag} onCancel={() => setEditing(null)}
                  onDelete={editing.id ? deleteTag : null} />
              </div>
            </div>
          ) : (
            <div className="hidden space-y-4 lg:sticky lg:top-20 lg:block">
              <div className="card-gold p-5">
                <div className="eyebrow mb-2">Méthode</div>
                <ol className="space-y-2 text-sm text-zinc-300">
                  <li><b className="text-gold-light">1.</b> Lance la VOD, mets en pause sur chaque décision.</li>
                  <li><b className="text-gold-light">2.</b> « Taguer maintenant » récupère le timestamp.</li>
                  <li><b className="text-gold-light">3.</b> Pour un fight : réponds aux 3 questions.</li>
                  <li><b className="text-gold-light">4.</b> Écris ce qu’il fallait faire — c’est ça qui fait progresser.</li>
                </ol>
              </div>
              <div className="card p-5">
                <div className="eyebrow mb-3">Joueurs de la session</div>
                <div className="space-y-2">
                  {players.map((p) => {
                    const pt = tags.filter((t) => t.player_ids.includes(p.id))
                    return (
                      <Link key={p.id} to={`/rapports/${p.id}`} className="flex items-center justify-between rounded-lg px-2 py-1.5 text-sm hover:bg-white/[0.04]">
                        <span className="font-medium text-zinc-200">{p.name}</span>
                        <span className="flex gap-3 text-xs"><span className="text-good">✓ {pt.filter((t) => t.verdict === 'good').length}</span><span className="text-bad">✕ {pt.filter((t) => t.verdict === 'error').length}</span></span>
                      </Link>
                    )
                  })}
                </div>
              </div>
            </div>
          )}
        </aside>
      </div>
    </>
  )
}
