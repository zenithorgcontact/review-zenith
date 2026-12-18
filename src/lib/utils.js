// Formats de temps, parsing VOD, liens horodatés.

export function fmtTs(sec) {
  sec = Math.max(0, Math.floor(sec || 0))
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60
  const pad = (n) => String(n).padStart(2, '0')
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`
}

// Accepte "1:02:03", "62:03", "123", "1h2m3s"
export function parseTs(str) {
  if (str == null) return 0
  str = String(str).trim()
  const hms = str.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/i)
  if (hms && /[hm]/i.test(str)) return (+hms[1] || 0) * 3600 + (+hms[2] || 0) * 60 + (+hms[3] || 0)
  const parts = str.split(':').map((x) => parseInt(x, 10) || 0)
  return parts.reduce((acc, n) => acc * 60 + n, 0)
}

export function parseVod(url) {
  if (!url) return null
  try {
    const u = new URL(url.trim())
    const host = u.hostname.replace(/^www\.|^m\./, '')
    if (host === 'youtu.be') return { type: 'youtube', id: u.pathname.slice(1).split('/')[0] }
    if (host.endsWith('youtube.com')) {
      if (u.searchParams.get('v')) return { type: 'youtube', id: u.searchParams.get('v') }
      const m = u.pathname.match(/\/(?:live|embed|shorts|v)\/([\w-]{6,})/)
      if (m) return { type: 'youtube', id: m[1] }
    }
    if (host.endsWith('twitch.tv')) {
      const m = u.pathname.match(/\/videos\/(\d+)/)
      if (m) return { type: 'twitch', id: m[1] }
    }
  } catch { /* URL invalide */ }
  return null
}

export function vodLinkAt(url, sec) {
  const v = parseVod(url)
  sec = Math.floor(sec || 0)
  if (!v) return url || ''
  if (v.type === 'youtube') return `https://youtu.be/${v.id}?t=${sec}`
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60
  return `https://www.twitch.tv/videos/${v.id}?t=${h}h${m}m${s}s`
}

export const fmtDate = (d) => d ? new Date(d + (d.length === 10 ? 'T12:00:00' : '')).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }) : ''
export const pct = (x) => (x == null ? '—' : `${Math.round(x * 100)} %`)
export const cx = (...a) => a.filter(Boolean).join(' ')

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true }
  catch {
    const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select()
    const ok = document.execCommand('copy'); ta.remove(); return ok
  }
}
