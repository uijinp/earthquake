import type { Earthquake } from '../state/types'
import { formatDepth, formatMag, formatTime, magClass } from '../utils/format'

type Props = {
  quake: Earthquake
}

export function QuakePopup({ quake }: Props) {
  return (
    <div className="quake-popup">
      <div className={`popup-mag ${magClass(quake.mag)}`}>M{formatMag(quake.mag)}</div>
      <div className="popup-place">{quake.place}</div>
      <dl className="popup-meta">
        <div>
          <dt>Time</dt>
          <dd className="mono">{formatTime(quake.time, 'UTC')}</dd>
        </div>
        <div>
          <dt>Depth</dt>
          <dd className="mono">{formatDepth(quake.depthKm)}</dd>
        </div>
        <div>
          <dt>Coords</dt>
          <dd className="mono">
            {quake.lat.toFixed(3)}, {quake.lon.toFixed(3)}
          </dd>
        </div>
        <div>
          <dt>Source</dt>
          <dd className="mono">{quake.source.toUpperCase()}</dd>
        </div>
      </dl>
      {quake.url && (
        <a href={quake.url} target="_blank" rel="noreferrer" className="popup-link">
          {quake.source === 'emsc' ? 'EMSC detail →' : 'USGS detail →'}
        </a>
      )}
    </div>
  )
}
