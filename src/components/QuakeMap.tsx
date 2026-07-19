import { useEffect } from 'react'
import {
  CircleMarker,
  MapContainer,
  Popup,
  TileLayer,
  useMap,
} from 'react-leaflet'
import type { Earthquake } from '../state/types'
import { isRecent, magColor, magRadius } from '../utils/format'
import { QuakePopup } from './QuakePopup'

type Props = {
  earthquakes: Earthquake[]
  selectedId: string | null
  focusTarget: Earthquake | null
  onSelect: (q: Earthquake) => void
  onFocusHandled: () => void
}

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
    map.flyTo([target.lat, target.lon], Math.max(map.getZoom(), 5), {
      duration: 1.1,
    })
    onDone()
  }, [target, map, onDone])
  return null
}

/** Keep tiles correct when side panels collapse / viewport changes */
function ResizeInvalidator() {
  const map = useMap()
  useEffect(() => {
    const el = map.getContainer().parentElement ?? map.getContainer()
    const ro = new ResizeObserver(() => {
      map.invalidateSize({ animate: false })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [map])
  return null
}

export function QuakeMap({
  earthquakes,
  selectedId,
  focusTarget,
  onSelect,
  onFocusHandled,
}: Props) {
  // Render smaller mags first so larger ones paint on top
  const sorted = [...earthquakes].sort((a, b) => a.mag - b.mag)

  return (
    <div className="map-shell">
      <MapContainer
        center={[20, 0]}
        zoom={2}
        minZoom={2}
        maxZoom={12}
        worldCopyJump
        className="quake-map"
        zoomControl
      >
        {/* Esri Dark Gray — English labels, neutral global style (not OSM local-name tiles) */}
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
        {sorted.map((q) => {
          const color = magColor(q.mag)
          const radius = magRadius(q.mag)
          const recent = isRecent(q)
          const selected = q.id === selectedId
          return (
            <CircleMarker
              key={q.id}
              center={[q.lat, q.lon]}
              radius={radius}
              pathOptions={{
                color: selected ? '#ffffff' : color,
                weight: selected ? 2 : 1,
                fillColor: color,
                fillOpacity: recent ? 0.85 : 0.55,
                className: [
                  'quake-circle',
                  recent ? 'pulse' : '',
                  selected ? 'selected' : '',
                ]
                  .filter(Boolean)
                  .join(' '),
              }}
              eventHandlers={{
                click: () => onSelect(q),
              }}
            >
              <Popup>
                <QuakePopup quake={q} />
              </Popup>
            </CircleMarker>
          )
        })}
      </MapContainer>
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
