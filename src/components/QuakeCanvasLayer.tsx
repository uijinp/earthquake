import { useEffect, useRef } from 'react'
import { useMap } from 'react-leaflet'
import type { Earthquake } from '../state/types'
import { isRecent, magColor, magRadius, wrapLonToView } from '../utils/format'

type Props = {
  earthquakes: Earthquake[]
  selectedId: string | null
  hoverId: string | null
  newIds: Set<string>
  onSelect: (q: Earthquake) => void
  onHover: (id: string | null) => void
}

/** Cap animated pulse rings to bound CPU cost */
const MAX_PULSE = 36

/**
 * Single-canvas marker layer (constant DOM). Viewport-culls, hit-tests clicks,
 * and only animates a limited set of pulse rings.
 */
export function QuakeCanvasLayer({
  earthquakes,
  selectedId,
  hoverId,
  newIds,
  onSelect,
  onHover,
}: Props) {
  const map = useMap()
  const quakesRef = useRef(earthquakes)
  const selectedRef = useRef(selectedId)
  const hoverRef = useRef(hoverId)
  const newIdsRef = useRef(newIds)
  const onSelectRef = useRef(onSelect)
  const onHoverRef = useRef(onHover)
  const rafRef = useRef(0)
  const drawRef = useRef<() => void>(() => {})

  quakesRef.current = earthquakes
  selectedRef.current = selectedId
  hoverRef.current = hoverId
  newIdsRef.current = newIds
  onSelectRef.current = onSelect
  onHoverRef.current = onHover

  useEffect(() => {
    const container = map.getContainer()
    const canvas = document.createElement('canvas')
    canvas.className = 'quake-canvas-layer'
    canvas.setAttribute('aria-hidden', 'true')
    Object.assign(canvas.style, {
      position: 'absolute',
      left: '0',
      top: '0',
      width: '100%',
      height: '100%',
      pointerEvents: 'auto',
      zIndex: '450',
    })
    container.appendChild(canvas)

    const resize = () => {
      const size = map.getSize()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.max(1, Math.floor(size.x * dpr))
      canvas.height = Math.max(1, Math.floor(size.y * dpr))
      canvas.style.width = `${size.x}px`
      canvas.style.height = `${size.y}px`
      const ctx = canvas.getContext('2d')
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      draw()
    }

    const draw = () => {
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      const size = map.getSize()
      ctx.clearRect(0, 0, size.x, size.y)

      const bounds = map.getBounds().pad(0.1)
      const centerLon = map.getCenter().lng
      const now = performance.now()
      const quakes = quakesRef.current
      const selectedIdNow = selectedRef.current
      const hoverIdNow = hoverRef.current
      const newIdsNow = newIdsRef.current

      // Small → large so bigger events sit on top
      const sorted = quakes.length > 1
        ? [...quakes].sort((a, b) => a.mag - b.mag)
        : quakes

      let pulseBudget = MAX_PULSE
      let needsPulse = false

      for (const q of sorted) {
        const lon = wrapLonToView(q.lon, centerLon)
        if (!bounds.contains([q.lat, lon])) continue

        const pt = map.latLngToContainerPoint([q.lat, lon])
        // Skip if off-screen in pixel space (extra safety)
        if (pt.x < -40 || pt.y < -40 || pt.x > size.x + 40 || pt.y > size.y + 40) {
          continue
        }

        const baseR = magRadius(q.mag)
        const isSel = q.id === selectedIdNow
        const isHover = q.id === hoverIdNow
        const isNew = newIdsNow.has(q.id)
        const recent = isRecent(q)
        const r = isSel || isHover ? baseR * 1.25 : baseR
        const color = magColor(q.mag)

        if (
          pulseBudget > 0 &&
          (recent || isNew || q.mag >= 5 || isSel || isHover)
        ) {
          pulseBudget -= 1
          needsPulse = true
          const period = isNew ? 1100 : 1800
          const phase = (now % period) / period
          const ringR = r * (1.35 + phase * 1.35)
          ctx.beginPath()
          ctx.arc(pt.x, pt.y, ringR, 0, Math.PI * 2)
          ctx.strokeStyle = color
          ctx.globalAlpha = Math.max(0.05, 0.55 * (1 - phase))
          ctx.lineWidth = isNew ? 2 : 1.2
          ctx.stroke()
          ctx.globalAlpha = 1
        }

        ctx.beginPath()
        ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2)
        ctx.fillStyle = color
        ctx.globalAlpha = recent || isNew ? 0.9 : isHover ? 0.85 : 0.55
        ctx.fill()
        ctx.globalAlpha = 1
        ctx.lineWidth = isSel ? 2.5 : isHover ? 2 : 1
        ctx.strokeStyle = isSel || isHover ? '#ffffff' : color
        ctx.stroke()
      }

      if (needsPulse) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = requestAnimationFrame(draw)
      }
    }

    drawRef.current = draw

    const hitTest = (clientX: number, clientY: number): Earthquake | null => {
      const rect = canvas.getBoundingClientRect()
      const x = clientX - rect.left
      const y = clientY - rect.top
      const centerLon = map.getCenter().lng
      let best: Earthquake | null = null
      let bestScore = -Infinity
      for (const q of quakesRef.current) {
        const lon = wrapLonToView(q.lon, centerLon)
        const pt = map.latLngToContainerPoint([q.lat, lon])
        const hitR = magRadius(q.mag) + 6
        const d = Math.hypot(pt.x - x, pt.y - y)
        if (d <= hitR) {
          // Prefer closer, then larger magnitude
          const score = -d * 10 + q.mag
          if (score > bestScore) {
            bestScore = score
            best = q
          }
        }
      }
      return best
    }

    const onClick = (e: MouseEvent) => {
      const q = hitTest(e.clientX, e.clientY)
      if (q) {
        e.preventDefault()
        e.stopPropagation()
        onSelectRef.current(q)
      }
    }

    let hoverRaf = 0
    let lastHoverId: string | null = null
    const onMove = (e: MouseEvent) => {
      cancelAnimationFrame(hoverRaf)
      hoverRaf = requestAnimationFrame(() => {
        const q = hitTest(e.clientX, e.clientY)
        canvas.style.cursor = q ? 'pointer' : ''
        const id = q ? q.id : null
        if (id !== lastHoverId) {
          lastHoverId = id
          onHoverRef.current(id)
        }
      })
    }

    const onLeave = () => {
      canvas.style.cursor = ''
      lastHoverId = null
      onHoverRef.current(null)
    }

    const scheduleDraw = () => {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = requestAnimationFrame(draw)
    }

    map.on('move', scheduleDraw)
    map.on('zoom', scheduleDraw)
    map.on('moveend', scheduleDraw)
    map.on('zoomend', scheduleDraw)
    map.on('resize', resize)

    canvas.addEventListener('click', onClick)
    canvas.addEventListener('mousemove', onMove)
    canvas.addEventListener('mouseleave', onLeave)

    resize()

    return () => {
      cancelAnimationFrame(rafRef.current)
      cancelAnimationFrame(hoverRaf)
      map.off('move', scheduleDraw)
      map.off('zoom', scheduleDraw)
      map.off('moveend', scheduleDraw)
      map.off('zoomend', scheduleDraw)
      map.off('resize', resize)
      canvas.removeEventListener('click', onClick)
      canvas.removeEventListener('mousemove', onMove)
      canvas.removeEventListener('mouseleave', onLeave)
      canvas.remove()
    }
  }, [map])

  // Redraw when quake data / selection / hover changes
  useEffect(() => {
    cancelAnimationFrame(rafRef.current)
    rafRef.current = requestAnimationFrame(() => drawRef.current())
  }, [earthquakes, selectedId, hoverId, newIds])

  return null
}
