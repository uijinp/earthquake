import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CircleMarker,
  MapContainer,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet'
import type { Earthquake } from '../state/types'
import {
  formatMag,
  isRecent,
  magColor,
  magRadius,
  wrapLonToView,
} from '../utils/format'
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
    // Wrap into the current world-copy so flyTo doesn't leap across the antimeridian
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
      // Debounce — avoid layout thrash during poll UI updates
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        map.invalidateSize({ animate: false })
      }, 120)
    })
    ro.observe(el)
    return () => {
      ro.disconnect()
      window.clearTimeout(timer)
    }
  }, [map])
  return null
}

function ViewTracker({
  onViewChange,
}: {
  onViewChange: (lat: number, lon: number, zoom: number) => void
}) {
  const onViewChangeRef = useRef(onViewChange)
  onViewChangeRef.current = onViewChange

  const map = useMapEvents({
    mousemove(e) {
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

/** Keep a stable center-lon ref for wrapping markers without re-mounting MapContainer */
function CenterLonSync({ onCenterLon }: { onCenterLon: (lon: number) => void }) {
  const map = useMap()
  const onCenterLonRef = useRef(onCenterLon)
  onCenterLonRef.current = onCenterLon

  useMapEvents({
    moveend() {
      onCenterLonRef.current(map.getCenter().lng)
    },
    zoomend() {
      onCenterLonRef.current(map.getCenter().lng)
    },
  })

  useEffect(() => {
    onCenterLonRef.current(map.getCenter().lng)
  }, [map])

  return null
}

export function QuakeMap({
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
  // View longitude used to place markers on the correct world-copy
  const [viewLon, setViewLon] = useState(DEFAULT_CENTER[1])

  const handleViewChange = useCallback((lat: number, lon: number, zoom: number) => {
    setCursor({ lat, lon, zoom })
  }, [])

  const handleCenterLon = useCallback((lon: number) => {
    setViewLon((prev) => (Math.abs(prev - lon) < 0.0001 ? prev : lon))
  }, [])

  const sorted = useMemo(
    () => [...earthquakes].sort((a, b) => a.mag - b.mag),
    [earthquakes],
  )

  const selected = earthquakes.find((q) => q.id === selectedId) ?? null

  return (
    <div className="map-shell">
      <MapContainer
        center={DEFAULT_CENTER}
        zoom={DEFAULT_ZOOM}
        minZoom={2}
        maxZoom={12}
        // worldCopyJump caused "snap back" toward the prime-meridian world copy
        worldCopyJump={false}
        className="quake-map"
        zoomControl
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
        <CenterLonSync onCenterLon={handleCenterLon} />

        {sorted.map((q) => {
          const color = magColor(q.mag)
          const radius = magRadius(q.mag)
          const recent = isRecent(q)
          const isSel = q.id === selectedId
          const isHover = q.id === hoverId
          const isNew = newIds.has(q.id)
          const showRing = recent || q.mag >= 5 || isNew || isSel || isHover
          const ringR = radius * (isHover || isSel ? 2.4 : isNew ? 2.8 : 2.1)
          // Wrap each marker into the current view's longitude range
          const lon = wrapLonToView(q.lon, viewLon)

          return (
            <Fragment key={q.id}>
              {showRing && (
                <CircleMarker
                  center={[q.lat, lon]}
                  radius={ringR}
                  pathOptions={{
                    color,
                    weight: isNew ? 2 : 1.25,
                    fillOpacity: 0,
                    opacity: isHover || isSel ? 0.95 : 0.55,
                    className: [
                      'quake-ring',
                      recent || isNew ? 'pulse-ring' : '',
                      isNew ? 'is-new-ring' : '',
                    ]
                      .filter(Boolean)
                      .join(' '),
                  }}
                  interactive={false}
                />
              )}
              <CircleMarker
                center={[q.lat, lon]}
                radius={isHover || isSel ? radius * 1.25 : radius}
                pathOptions={{
                  color: isSel || isHover ? '#ffffff' : color,
                  weight: isSel ? 2.5 : isHover ? 2 : 1,
                  fillColor: color,
                  fillOpacity: recent || isNew ? 0.9 : isHover ? 0.8 : 0.55,
                  className: [
                    'quake-circle',
                    recent ? 'pulse' : '',
                    isSel ? 'selected' : '',
                    isNew ? 'is-new-dot' : '',
                  ]
                    .filter(Boolean)
                    .join(' '),
                }}
                eventHandlers={{
                  click: () => onSelect(q),
                  mouseover: () => onHover(q.id),
                  mouseout: () => onHover(null),
                }}
              >
                <Popup>
                  <QuakePopup quake={q} />
                </Popup>
              </CircleMarker>
            </Fragment>
          )
        })}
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
