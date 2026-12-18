// Carte en SVG : image de référence + calques (trajet, drops, zones).
// Coordonnées des calques normalisées entre 0 et 1 (fractions de l'image).
import { useEffect, useRef, useState } from 'react'

export function useImageAspect(url) {
  const [aspect, setAspect] = useState(1)
  useEffect(() => {
    if (!url) return
    const img = new Image()
    img.onload = () => setAspect(img.naturalHeight / img.naturalWidth || 1)
    img.src = url
  }, [url])
  return aspect
}

/**
 * focus : [x0, y0, x1, y1] zone à cadrer (fractions), sinon carte entière.
 * children(ctx) : ctx = { P(x, y) -> [sx, sy], r(px) -> rayon en unités SVG, unit }
 * onPick(x, y) : clic sur la carte (fractions), ex. saisie d'un drop.
 */
export default function MapView({ imageUrl, focus, children, onPick, className = '', cursor }) {
  const aspect = useImageAspect(imageUrl)
  const svg = useRef(null)
  let [x0, y0, x1, y1] = focus || [0, 0, 1, 1]
  // Cadrage carré au minimum de 25 % de la carte, centré sur la zone.
  const side = Math.min(1, Math.max(x1 - x0, (y1 - y0) * aspect, 0.25) * 1.2)
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2
  const vx = Math.min(Math.max(cx - side / 2, 0), 1 - side)
  const vh = Math.min(side, aspect)
  const vy = Math.min(Math.max(cy * aspect - vh / 2, 0), aspect - vh)
  const vb = focus ? [vx, vy, side, vh] : [0, 0, 1, aspect]
  const unit = vb[2] / 600 // ≈ 1 px pour une carte affichée sur 600 px de large
  const ctx = { P: (x, y) => [x, y * aspect], r: (px) => px * unit, unit, aspect }

  function click(e) {
    if (!onPick) return
    const pt = svg.current.createSVGPoint()
    pt.x = e.clientX; pt.y = e.clientY
    const p = pt.matrixTransform(svg.current.getScreenCTM().inverse())
    if (p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= aspect) onPick(p.x, p.y / aspect)
  }

  return (
    <svg ref={svg} viewBox={vb.join(' ')} onClick={click} role="img"
      className={`block h-auto w-full rounded-xl bg-ink-900 ${className}`} style={{ cursor: cursor || (onPick ? 'crosshair' : 'default') }}>
      {imageUrl && <image href={imageUrl} x="0" y="0" width="1" height={aspect} preserveAspectRatio="none" style={{ filter: 'saturate(.6) brightness(.72)' }} />}
      {children?.(ctx)}
    </svg>
  )
}

export function bbox(points) {
  if (!points?.length) return null
  const xs = points.map((p) => p[1]), ys = points.map((p) => p[2])
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
}

export function positionAt(points, t) {
  if (!points?.length) return null
  if (t <= points[0][0]) return [points[0][1], points[0][2]]
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i]
    if (t <= b[0]) {
      const k = (t - a[0]) / Math.max(b[0] - a[0], 1e-6)
      return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
    }
  }
  const l = points[points.length - 1]
  return [l[1], l[2]]
}

// Zone (POI) qui contient un point.
export function poiAt(pois, x, y) {
  return (pois || []).find((p) => x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h)?.name || null
}
