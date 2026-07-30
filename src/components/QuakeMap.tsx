import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CircleMarker,
  MapContainer,
  Popup,
  TileLayer,
  useMap,
} from 'react-leaflet'
import type { LeafletMouseEvent } from 'leaflet'
import type { Earthquake } from '../state/types'
import {
  formatMag,
  magColor,
  magRadius,
  normalizeLon,
  wrapLonToView,
} from '../utils/format'
import { QuakeCanvasLayer } from './QuakeCanvasLayer'
import { QuakePopup } from './QuakePopup'

type Props = {
  earthquakes: Earthquake[]
  selectedId: string | null
  hoverId: string | null
  newIds: Set<string>
  focusTarget: Earthquake | null
  onSelect: (q: Earthquake) => void
  onHover: (id: string | null) => void
  onFocusHandled: () => void
}

/** Pacific-centered default so Ring of Fire (Asia + Americas) shares one view */
const DEFAULT_CENTER: [number, number] = [15, 150]
const DEFAULT_ZOOM = 2

/** Zoom the map settles at when focusing an event from a wide view */
const FOCUS_ZOOM = 4

function FocusController({
  target,
  onDone,
}: {
  target: Earthquake | null
  onDone: () => void
}) {
  const map = useMap()

  useEffect(() => {
    if (!target) return
    const lon = wrapLonToView(target.lon, map.getCenter().lng)
    const dest: [number, number] = [target.lat, lon]
    const zoom = Math.max(map.getZoom(), FOCUS_ZOOM)

    // Perceptual travel distance: how many viewport-widths the view moves.
    // A fixed duration makes short hops crawl and half-globe jumps whip past.
    const travelPx = map
      .latLngToContainerPoint(map.getCenter())
      .distanceTo(map.latLngToContainerPoint(dest))
    const screens = travelPx / Math.max(1, map.getSize().x)
    const zoomDelta = Math.abs(zoom - map.getZoom())

    if (screens > 1.5) {
      // Long haul. flyTo's parabola dips below minZoom here, which strands the
      // tile layer off-screen, and even when it survives the view whips past
      // half the globe. Cut straight there — one setView, on an in-world
      // centre, so the move fires a single clean moveend.
      map.setView([target.lat, normalizeLon(lon)], zoom, { animate: false })
    } else if (screens < 0.3 && zoomDelta === 0) {
      // Already close and at the right scale — a plain pan reads as a nudge
      // instead of a zoom-out/zoom-in swoop.
      map.panTo(dest, { animate: true, duration: 0.45, easeLinearity: 0.35 })
    } else {
      const duration = Math.min(
        1.4,
        Math.max(0.7, 0.55 + screens * 0.25 + zoomDelta * 0.12),
      )
      map.flyTo(dest, zoom, { duration, easeLinearity: 0.28 })
    }
    onDone()
  }, [target, map, onDone])

  return null
}

function ResizeInvalidator() {
  const map = useMap()
  useEffect(() => {
    const el = map.getContainer().parentElement ?? map.getContainer()
    let timer = 0
    const ro = new ResizeObserver(() => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        map.invalidateSize({ animate: false })
      }, 150)
    })
    ro.observe(el)
    return () => {
      ro.disconnect()
      window.clearTimeout(timer)
    }
  }, [map])
  return null
}

/** Throttled cursor readout — moveend/zoomend always; mousemove ≤10Hz */
function ViewTracker({
  onViewChange,
}: {
  onViewChange: (lat: number, lon: number, zoom: number) => void
}) {
  const onViewChangeRef = useRef(onViewChange)
  onViewChangeRef.current = onViewChange
  const lastMoveTs = useRef(0)

  const map = useMap()

  // Bind once. useMapEvents takes a fresh handler object every render, so it
  // detaches and reattaches on each one — and a non-animated setView fires its
  // moveend synchronously inside that gap, which silently drops the update.
  useEffect(() => {
    const report = () => {
      const c = map.getCenter()
      onViewChangeRef.current(c.lat, c.lng, map.getZoom())
    }
    const onMouseMove = (e: LeafletMouseEvent) => {
      const now = performance.now()
      if (now - lastMoveTs.current < 100) return
      lastMoveTs.current = now
      onViewChangeRef.current(e.latlng.lat, e.latlng.lng, map.getZoom())
    }

    map.on('mousemove', onMouseMove)
    map.on('moveend', report)
    map.on('zoomend', report)
    report()

    return () => {
      map.off('mousemove', onMouseMove)
      map.off('moveend', report)
      map.off('zoomend', report)
    }
  }, [map])

  return null
}

/** Single vector marker only for the selected event (popup host) */
function SelectedMarker({ quake }: { quake: Earthquake }) {
  const map = useMap()
  const lon = wrapLonToView(quake.lon, map.getCenter().lng)
  const r = magRadius(quake.mag)
  return (
    <CircleMarker
      center={[quake.lat, lon]}
      radius={r * 1.15}
      pathOptions={{
        color: '#ffffff',
        weight: 2,
        fillColor: magColor(quake.mag),
        fillOpacity: 0.15,
        opacity: 0.9,
      }}
    >
      <Popup autoPan={false}>
        <QuakePopup quake={quake} />
      </Popup>
    </CircleMarker>
  )
}

function QuakeMapInner({
  earthquakes,
  selectedId,
  hoverId,
  newIds,
  focusTarget,
  onSelect,
  onHover,
  onFocusHandled,
}: Props) {
  const [cursor, setCursor] = useState({
    lat: DEFAULT_CENTER[0],
    lon: DEFAULT_CENTER[1],
    zoom: DEFAULT_ZOOM,
  })

  const handleViewChange = useCallback((lat: number, lon: number, zoom: number) => {
    setCursor((prev) => {
      if (
        Math.abs(prev.lat - lat) < 0.0005 &&
        Math.abs(prev.lon - lon) < 0.0005 &&
        Math.abs(prev.zoom - zoom) < 0.05
      ) {
        return prev
      }
      return { lat, lon, zoom }
    })
  }, [])

  const selected = useMemo(
    () => earthquakes.find((q) => q.id === selectedId) ?? null,
    [earthquakes, selectedId],
  )

  return (
    <div className="map-shell">
      <MapContainer
        center={DEFAULT_CENTER}
        zoom={DEFAULT_ZOOM}
        minZoom={2}
        maxZoom={12}
        worldCopyJump={false}
        className="quake-map"
        zoomControl
        preferCanvas
      >
        <TileLayer
          attribution='Tiles &copy; Esri &mdash; Esri, HERE, Garmin, FAO, NOAA, USGS'
          url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}"
          maxZoom={16}
        />
        <TileLayer
          attribution=""
          url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}"
          maxZoom={16}
          opacity={0.85}
        />
        <FocusController target={focusTarget} onDone={onFocusHandled} />
        <ResizeInvalidator />
        <ViewTracker onViewChange={handleViewChange} />
        <QuakeCanvasLayer
          earthquakes={earthquakes}
          selectedId={selectedId}
          hoverId={hoverId}
          newIds={newIds}
          onSelect={onSelect}
          onHover={onHover}
        />
        {selected && <SelectedMarker quake={selected} />}
      </MapContainer>

      <div className="map-hud" aria-hidden>
        <div className="hud-corner tl" />
        <div className="hud-corner tr" />
        <div className="hud-corner bl" />
        <div className="hud-corner br" />
        <div className="hud-scanlines" />
        <div className="hud-radar" />
        <div className="hud-vignette" />
        {selected && (
          <div className="hud-target-banner mono">
            <span className="hud-target-tag">LOCK</span>
            <span className="hud-target-mag" style={{ color: magColor(selected.mag) }}>
              M{formatMag(selected.mag)}
            </span>
            <span className="hud-target-place">{selected.place}</span>
            <span className="hud-target-coords">
              {selected.lat.toFixed(2)}°, {selected.lon.toFixed(2)}°
            </span>
          </div>
        )}
      </div>

      <div className="map-readout mono">
        <span>LAT {cursor.lat.toFixed(3)}°</span>
        <span>LON {cursor.lon.toFixed(3)}°</span>
        <span>Z {cursor.zoom.toFixed(1)}</span>
        <span className="readout-count">{earthquakes.length} PLOTTED</span>
      </div>

      <div className="map-legend">
        <span className="legend-title">Magnitude</span>
        <span>
          <i style={{ background: magColor(2) }} /> &lt;3
        </span>
        <span>
          <i style={{ background: magColor(4) }} /> 3–5
        </span>
        <span>
          <i style={{ background: magColor(5.5) }} /> 5–6
        </span>
        <span>
          <i style={{ background: magColor(7) }} /> 6+
        </span>
      </div>
    </div>
  )
}

export const QuakeMap = memo(QuakeMapInner)
