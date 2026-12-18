// Couche de données unique. Supabase si configuré, sinon mode démo (localStorage)
// qui reproduit les mêmes règles d'accès (coach = tout, joueur = ses sessions).
import { supabase, DEMO } from './supabase'
import { DEFAULT_ROSTER, PLAY_MAPS, MAP_PRESETS } from './constants'
import { demoSeed } from './seed'

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36))
const nowIso = () => new Date().toISOString()

/* ------------------------------------------------------------------ */
/* Mode démo                                                            */
/* ------------------------------------------------------------------ */
// Stockage tolérant : si localStorage est indisponible, on garde les données en mémoire.
const memStore = {}
const ls = {
  get: (k) => { try { return localStorage.getItem(k) } catch { return memStore[k] ?? null } },
  set: (k, v) => { try { localStorage.setItem(k, v) } catch { memStore[k] = v } },
  del: (k) => { try { localStorage.removeItem(k) } catch { delete memStore[k] } },
}
const LS_KEY = 'zenith-review-db-v1'
const LS_ME = 'zenith-review-me-v1'

function loadDb() {
  try {
    const raw = ls.get(LS_KEY)
    if (raw) return JSON.parse(raw)
  } catch { /* ignore */ }
  const roster = DEFAULT_ROSTER.map(([name, discord]) => ({ id: uid(), name, discord, email: null, active: true, created_at: nowIso() }))
  const db = { roster, players: [], sessions: [], tags: [], debriefs: [], settings: {} }
  Object.assign(db, demoSeed(roster, uid))
  saveDb(db)
  return db
}
function saveDb(db) { ls.set(LS_KEY, JSON.stringify(db)) }
let mem = null
const db = () => (mem ||= loadDb())
const commit = () => saveDb(mem)

const listeners = new Set()
function emitAuth() { listeners.forEach((fn) => fn()) }

function demoMe() {
  try { return JSON.parse(ls.get(LS_ME)) } catch { return null }
}
const visibleSession = (me, s) => me?.role === 'coach' || (me?.roster_id && s.player_ids.includes(me.roster_id))

/* ------------------------------------------------------------------ */
/* API                                                                  */
/* ------------------------------------------------------------------ */
const throwIf = ({ data, error }) => { if (error) throw new Error(error.message); return data }

export const api = {
  demo: DEMO,

  /* ---------- Auth ---------- */
  async me() {
    if (DEMO) return demoMe()
    const { data } = await supabase.auth.getSession()
    const user = data.session?.user
    if (!user) return null
    const { data: p } = await supabase.from('players').select('*').eq('id', user.id).maybeSingle()
    return {
      id: user.id,
      email: user.email,
      display_name: p?.display_name || user.user_metadata?.full_name || user.email,
      role: p?.role || 'player',
      roster_id: p?.roster_id || null,
    }
  },
  onAuthChange(fn) {
    if (DEMO) { listeners.add(fn); return () => listeners.delete(fn) }
    const { data } = supabase.auth.onAuthStateChange(() => fn())
    return () => data.subscription.unsubscribe()
  },
  async signInEmail(email, password) {
    throwIf(await supabase.auth.signInWithPassword({ email, password }))
  },
  async signUpEmail(email, password) {
    return throwIf(await supabase.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname } }))
  },
  async magicLink(email) {
    throwIf(await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname } }))
  },
  async signInTwitch() {
    throwIf(await supabase.auth.signInWithOAuth({ provider: 'twitch', options: { redirectTo: location.origin + location.pathname } }))
  },
  async signInDiscord() {
    throwIf(await supabase.auth.signInWithOAuth({ provider: 'discord', options: { redirectTo: location.origin + location.pathname } }))
  },
  demoLogin(identity) {
    ls.set(LS_ME, JSON.stringify(identity)); emitAuth()
  },
  async signOut() {
    if (DEMO) { ls.del(LS_ME); emitAuth(); return }
    await supabase.auth.signOut()
  },
  resetDemo() { ls.del(LS_KEY); mem = null },

  /* ---------- Roster ---------- */
  async roster() {
    if (DEMO) return [...db().roster].sort((a, b) => a.created_at.localeCompare(b.created_at))
    return throwIf(await supabase.from('roster').select('*').order('created_at'))
  },
  async saveRoster(r) {
    if (DEMO) {
      const d = db()
      if (r.id) Object.assign(d.roster.find((x) => x.id === r.id), r)
      else d.roster.push({ ...r, id: uid(), created_at: nowIso(), active: r.active ?? true })
      commit(); return
    }
    if (r.id) throwIf(await supabase.from('roster').update(r).eq('id', r.id))
    else throwIf(await supabase.from('roster').insert(r))
  },
  async deleteRoster(id) {
    if (DEMO) { const d = db(); d.roster = d.roster.filter((x) => x.id !== id); commit(); return }
    throwIf(await supabase.from('roster').delete().eq('id', id))
  },

  /* ---------- Comptes (players) ---------- */
  async accounts() {
    if (DEMO) return []
    return throwIf(await supabase.from('players').select('*').order('created_at'))
  },
  async saveAccount(a) {
    throwIf(await supabase.from('players').update({ role: a.role, roster_id: a.roster_id || null }).eq('id', a.id))
  },

  /* ---------- Sessions ---------- */
  async sessions() {
    if (DEMO) {
      const me = demoMe()
      return db().sessions.filter((s) => visibleSession(me, s)).sort((a, b) => b.played_at.localeCompare(a.played_at) || b.created_at.localeCompare(a.created_at))
    }
    return throwIf(await supabase.from('sessions').select('*').order('played_at', { ascending: false }).order('created_at', { ascending: false }))
  },
  async session(id) {
    if (DEMO) {
      const s = db().sessions.find((x) => x.id === id)
      return s && visibleSession(demoMe(), s) ? s : null
    }
    return throwIf(await supabase.from('sessions').select('*').eq('id', id).maybeSingle())
  },
  async saveSession(s) {
    const row = { ...s, placement: s.placement === '' || s.placement == null ? null : Number(s.placement) }
    if (DEMO) {
      const d = db()
      if (row.id) { Object.assign(d.sessions.find((x) => x.id === row.id), row); commit(); return row.id }
      const id = uid(); d.sessions.push({ ...row, id, created_at: nowIso() }); commit(); return id
    }
    if (row.id) { throwIf(await supabase.from('sessions').update(row).eq('id', row.id)); return row.id }
    delete row.id
    const data = throwIf(await supabase.from('sessions').insert(row).select('id').single())
    return data.id
  },
  async deleteSession(id) {
    if (DEMO) { const d = db(); d.sessions = d.sessions.filter((x) => x.id !== id); d.tags = d.tags.filter((t) => t.session_id !== id); commit(); return }
    throwIf(await supabase.from('sessions').delete().eq('id', id))
  },

  /* ---------- Tags ---------- */
  async tags(sessionId) {
    if (DEMO) return db().tags.filter((t) => t.session_id === sessionId).sort((a, b) => a.ts - b.ts)
    return throwIf(await supabase.from('tags').select('*').eq('session_id', sessionId).order('ts'))
  },
  async allTags() {
    if (DEMO) {
      const ids = new Set((await api.sessions()).map((s) => s.id))
      return db().tags.filter((t) => ids.has(t.session_id))
    }
    return throwIf(await supabase.from('tags').select('*'))
  },
  async saveTag(t) {
    if (DEMO) {
      const d = db()
      if (t.id) Object.assign(d.tags.find((x) => x.id === t.id), t)
      else d.tags.push({ ...t, id: uid(), created_at: nowIso() })
      commit(); return
    }
    if (t.id) throwIf(await supabase.from('tags').update(t).eq('id', t.id))
    else { const row = { ...t }; delete row.id; throwIf(await supabase.from('tags').insert(row)) }
  },
  async deleteTag(id) {
    if (DEMO) { const d = db(); d.tags = d.tags.filter((x) => x.id !== id); commit(); return }
    throwIf(await supabase.from('tags').delete().eq('id', id))
  },

  /* ---------- Débriefs ---------- */
  async debriefs(rosterId) {
    if (DEMO) {
      const me = demoMe()
      if (me?.role !== 'coach' && me?.roster_id !== rosterId) return []
      return db().debriefs.filter((x) => x.roster_id === rosterId).sort((a, b) => b.created_at.localeCompare(a.created_at))
    }
    return throwIf(await supabase.from('debriefs').select('*').eq('roster_id', rosterId).order('created_at', { ascending: false }))
  },
  async saveDebrief(b) {
    if (DEMO) { db().debriefs.push({ ...b, id: uid(), created_at: nowIso() }); commit(); return }
    throwIf(await supabase.from('debriefs').insert(b))
  },
  async deleteDebrief(id) {
    if (DEMO) { const d = db(); d.debriefs = d.debriefs.filter((x) => x.id !== id); commit(); return }
    throwIf(await supabase.from('debriefs').delete().eq('id', id))
  },

  /* ---------- Réglages ---------- */
  async getSetting(key) {
    if (DEMO) return db().settings[key] || ''
    const data = throwIf(await supabase.from('settings').select('value').eq('key', key).maybeSingle())
    return data?.value || ''
  },
  async setSetting(key, value) {
    if (DEMO) { db().settings[key] = value; commit(); return }
    throwIf(await supabase.from('settings').upsert({ key, value }))
  },

  /* ---------- Lives & analyse automatique (serveur d'analyse requis) ---------- */
  async lives(kind = 'team') {
    if (DEMO) return []
    return throwIf(await supabase.from('lives').select('*').eq('kind', kind).order('created_at', { ascending: false }))
  },
  async createLive(live) {
    if (DEMO) throw new Error('L’analyse automatique nécessite Supabase et le serveur d’analyse (voir README).')
    const row = throwIf(await supabase.from('lives').insert(live).select('id').single())
    throwIf(await supabase.from('jobs').insert({ kind: live.kind === 'scout' ? 'scout' : 'split', live_id: row.id }))
    return row.id
  },
  async deleteLive(id) {
    throwIf(await supabase.from('lives').delete().eq('id', id))
  },
  async requestAnalysis(sessionId) {
    if (DEMO) throw new Error('L’analyse automatique nécessite Supabase et le serveur d’analyse (voir README).')
    throwIf(await supabase.from('sessions').update({ analysis_status: 'queued', analysis_progress: 0, analysis_message: 'En attente du serveur d’analyse…' }).eq('id', sessionId))
    throwIf(await supabase.from('jobs').insert({ kind: 'analyze', session_id: sessionId }))
  },

  /* ---------- Cartes (image de référence + zones) ---------- */
  async maps() {
    // Complète avec l'image et les zones fournies si le coach n'a rien mis
    const withPreset = (list) => list.map((m) => {
      const p = MAP_PRESETS[m.name]
      if (!p) return m
      return { ...m, image_url: m.image_url || p.image, pois: m.pois?.length ? m.pois : p.pois }
    })
    return withPreset(await this._maps())
  },
  async _maps() {
    if (DEMO) {
      const d = db()
      if (!d.maps) { d.maps = Object.fromEntries(PLAY_MAPS.map((name) => [name, { name, pois: [] }])); commit() }
      return Object.values(d.maps).sort((a, b) => a.name.localeCompare(b.name))
    }
    return throwIf(await supabase.from('maps').select('*').order('name'))
  },
  async saveMap(name, { file, pois }) {
    const patch = { name, updated_at: nowIso() }
    if (pois) patch.pois = pois
    if (file) {
      if (DEMO) patch.image_url = await downscale(file, 1600, 0.82)
      else {
        const path = `${name.replace(/[^\w-]+/g, '_')}-${Date.now()}.${(file.name.split('.').pop() || 'jpg').toLowerCase()}`
        throwIf(await supabase.storage.from('maps').upload(path, file, { upsert: true, contentType: file.type }))
        patch.image_url = supabase.storage.from('maps').getPublicUrl(path).data.publicUrl
      }
    }
    if (DEMO) { const d = db(); d.maps ||= {}; d.maps[name] = { pois: [], ...d.maps[name], ...patch }; commit(); return }
    throwIf(await supabase.from('maps').upsert(patch))
  },

  async deleteMap(name) {
    if (DEMO) { const d = db(); delete d.maps[name]; commit(); return }
    throwIf(await supabase.from('maps').delete().eq('name', name))
  },

  /* ---------- Spots de drop (scouting) ---------- */
  async drops(map, mode) {
    if (DEMO) return (db().drops ||= []).filter((x) => x.map === map && (!mode || x.mode === mode))
    let q = supabase.from('drops').select('*').eq('map', map)
    if (mode) q = q.eq('mode', mode)
    return throwIf(await q.order('played_at', { ascending: false }))
  },
  async addDrop(drop) {
    const row = { source: 'manuel', played_at: nowIso().slice(0, 10), ...drop }
    if (DEMO) { (db().drops ||= []).push({ ...row, id: uid(), created_at: nowIso() }); commit(); return }
    throwIf(await supabase.from('drops').insert(row))
  },
  async deleteDrop(id) {
    if (DEMO) { const d = db(); d.drops = (d.drops || []).filter((x) => x.id !== id); commit(); return }
    throwIf(await supabase.from('drops').delete().eq('id', id))
  },
}

// Réduit une image (mode démo : stockage navigateur limité).
function downscale(file, max, quality) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(img.src)
      resolve(c.toDataURL('image/jpeg', quality))
    }
    img.onerror = () => reject(new Error('Image illisible'))
    img.src = URL.createObjectURL(file)
  })
}
