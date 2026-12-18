// Lecteur VOD intégré (YouTube IFrame API / Twitch Embed) avec API impérative :
//   ref.current.getTime() -> secondes courantes (ou null)
//   ref.current.seek(sec)
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { parseVod } from '../lib/utils'

const scripts = {}
function loadScript(src, ready) {
  if (!scripts[src]) {
    scripts[src] = new Promise((resolve, reject) => {
      if (ready()) return resolve()
      if (src.includes('youtube')) {
        const prev = window.onYouTubeIframeAPIReady
        window.onYouTubeIframeAPIReady = () => { prev?.(); resolve() }
      }
      const el = document.createElement('script')
      el.src = src; el.async = true
      el.onload = () => { if (!src.includes('youtube')) resolve() }
      el.onerror = () => { delete scripts[src]; reject(new Error('Script VOD bloqué')) }
      document.head.appendChild(el)
    })
  }
  return scripts[src]
}

const VodPlayer = forwardRef(function VodPlayer({ url, startAt }, ref) {
  const host = useRef(null)
  const player = useRef(null)
  const [error, setError] = useState(null)
  const vod = parseVod(url)

  useImperativeHandle(ref, () => ({
    getTime() {
      const p = player.current
      if (!p) return null
      try { return Math.floor(p.getCurrentTime()) } catch { return null }
    },
    seek(sec) {
      const p = player.current
      if (!p) return
      try {
        if (vod?.type === 'youtube') { p.seekTo(sec, true); p.playVideo?.() }
        else { p.seek(sec); p.play?.() }
      } catch { /* ignore */ }
    },
    ready: () => !!player.current,
  }), [vod?.type])

  useEffect(() => {
    if (!vod || !host.current) return
    let cancelled = false
    setError(null)
    const mount = document.createElement('div')
    mount.style.width = '100%'; mount.style.height = '100%'
    host.current.innerHTML = ''
    host.current.appendChild(mount)

    if (vod.type === 'youtube') {
      loadScript('https://www.youtube.com/iframe_api', () => window.YT?.Player).then(() => {
        if (cancelled) return
        const p = new window.YT.Player(mount, {
          videoId: vod.id, width: '100%', height: '100%',
          playerVars: { rel: 0, modestbranding: 1, playsinline: 1, start: Math.floor(startAt || 0) },
          events: { onReady: () => { if (!cancelled) player.current = p } },
        })
      }).catch((e) => setError(e.message))
    } else {
      loadScript('https://player.twitch.tv/js/embed/v1.js', () => window.Twitch?.Player).then(() => {
        if (cancelled) return
        const p = new window.Twitch.Player(mount, {
          video: vod.id, width: '100%', height: '100%', autoplay: false,
          time: startAt ? `${Math.floor(startAt / 3600)}h${Math.floor((startAt % 3600) / 60)}m${Math.floor(startAt % 60)}s` : undefined,
          parent: [location.hostname || 'localhost'],
        })
        p.addEventListener(window.Twitch.Player.READY, () => { if (!cancelled) player.current = p })
      }).catch((e) => setError(e.message))
    }
    return () => {
      cancelled = true
      try { player.current?.destroy?.() } catch { /* ignore */ }
      player.current = null
    }
  }, [vod?.type, vod?.id])

  if (!vod) {
    return (
      <div className="grid aspect-video w-full place-items-center rounded-2xl border border-dashed border-white/10 bg-ink-900 p-6 text-center">
        <div>
          <div className="font-display text-zinc-300">Pas de VOD liée</div>
          <p className="mt-1 text-sm text-zinc-500">Ajoute un lien Twitch ou YouTube à la session. Tu peux quand même taguer en saisissant le timestamp à la main.</p>
        </div>
      </div>
    )
  }
  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-white/[0.06] bg-black">
      <div ref={host} className="absolute inset-0" />
      {error && <div className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-zinc-400">Impossible de charger le lecteur ({error}).</div>}
    </div>
  )
})

export default VodPlayer
