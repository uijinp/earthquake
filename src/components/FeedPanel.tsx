import { useEffect, useState } from 'react'
import type { Earthquake } from '../state/types'
import { formatMag, magClass, relativeTime } from '../utils/format'

type Props = {
  earthquakes: Earthquake[]
  newIds: Set<string>
  selectedId: string | null
  onSelect: (q: Earthquake) => void
}

export function FeedPanel({ earthquakes, newIds, selectedId, onSelect }: Props) {
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 15_000)
    return () => window.clearInterval(t)
  }, [])

  return (
    <aside className="panel panel-right">
      <div className="panel-head">
        <h2>Live Feed</h2>
        <span className="badge mono">{earthquakes.length}</span>
      </div>
      <ul className="feed-list">
        {earthquakes.length === 0 && (
          <li className="feed-empty">No events match current filters.</li>
        )}
        {earthquakes.map((q) => {
          const isNew = newIds.has(q.id)
          const isSel = selectedId === q.id
          return (
            <li key={q.id}>
              <button
                type="button"
                className={[
                  'feed-item',
                  isNew ? 'is-new' : '',
                  isSel ? 'is-selected' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => onSelect(q)}
              >
                <div className={`feed-mag ${magClass(q.mag)} mono`}>
                  {formatMag(q.mag)}
                </div>
                <div className="feed-body">
                  <div className="feed-place">{q.place}</div>
                  <div className="feed-meta mono">
                    <span>{relativeTime(q.time, now)}</span>
                    <span>·</span>
                    <span>{q.depthKm.toFixed(0)} km</span>
                    {isNew && <span className="new-tag">NEW</span>}
                  </div>
                </div>
              </button>
            </li>
          )
        })}
      </ul>
    </aside>
  )
}
