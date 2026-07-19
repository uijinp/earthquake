import type { Earthquake } from '../state/types'
import { formatMag, magClass, magColor } from '../utils/format'

type Props = {
  earthquakes: Earthquake[]
  newIds: Set<string>
  onSelect: (q: Earthquake) => void
}

export function EventTicker({ earthquakes, newIds, onSelect }: Props) {
  // Keep marquee light: newest 10 of M≥2.5 (or whatever is in the filtered list)
  const items = earthquakes.filter((q) => q.mag >= 2.5).slice(0, 10)
  if (items.length === 0) return null

  // Duplicate strip for seamless CSS marquee
  const strip = [...items, ...items]

  return (
    <div className="event-ticker" aria-label="Recent event stream">
      <div className="ticker-label">
        <span className="ticker-live-dot" />
        STREAM
      </div>
      <div className="ticker-viewport">
        <div className="ticker-track" style={{ animationDuration: `${Math.max(28, items.length * 3.2)}s` }}>
          {strip.map((q, i) => (
            <button
              key={`${q.id}-${i}`}
              type="button"
              className={`ticker-item ${newIds.has(q.id) ? 'is-new' : ''} ${magClass(q.mag)}`}
              onClick={() => onSelect(q)}
              title={q.place}
            >
              <span className="ticker-mag mono" style={{ color: magColor(q.mag) }}>
                M{formatMag(q.mag)}
              </span>
              <span className="ticker-place">{q.place}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
