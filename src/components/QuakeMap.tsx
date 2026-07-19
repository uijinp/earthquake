import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CircleMarker,
  MapContainer,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet'
import type { Earthquake } from '../state/types'
import { formatMag, magColor, magRadius, wrapLonToView } from '../utils/format'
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
    map.flyTo([target.lat, lon], Math.max(map.getZoom(), 4), {
      duration: 1.0,
    })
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

  const map = useMapEvents({
    mousemove(e) {
      const now = performance.now()
      if (now - lastMoveTs.current < 100) return
      lastMoveTs.current = now
      onViewChangeRef.current(e.latlng.lat, e.latlng.lng, map.getZoom())
    },
    moveend() {
      const c = map.getCenter()
      onViewChangeRef.current(c.lat, c.lng, map.getZoom())
    },
    zoomend() {
      const c = map.getCenter()
      onViewChangeRef.current(c.lat, c.lng, map.getZoom())
    },
  })

  useEffect(() => {
    const c = map.getCenter()
    onViewChangeRef.current(c.lat, c.lng, map.getZoom())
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
