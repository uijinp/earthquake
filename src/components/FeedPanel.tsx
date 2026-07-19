import { useEffect, useState } from 'react'
import { usePanelCollapsed } from '../hooks/usePanelCollapsed'
import type { Earthquake } from '../state/types'
import { formatMag, magClass, relativeTime } from '../utils/format'

type Props = {
  earthquakes: Earthquake[]
  newIds: Set<string>
  selectedId: string | null
  onSelect: (q: Earthquake) => void
  isLoading: boolean
  minMag: number
}

function FeedSkeleton() {
  return (
    <ul className="feed-list" aria-busy="true" aria-label="Loading events">
      {Array.from({ length: 8 }, (_, i) => (
        <li key={i} className="feed-skeleton-item">
          <div className="sk-mag skeleton" />
          <div className="sk-body">
            <div className="sk-line skeleton" />
            <div className="sk-line short skeleton" />
          </div>
        </li>
      ))}
    </ul>
  )
}

export function FeedPanel({
  earthquakes,
  newIds,
  selectedId,
  onSelect,
  isLoading,
  minMag,
}: Props) {
  const [now, setNow] = useState(Date.now())
  // Mobile default: expanded so newest events stay visible
  const { collapsed, isMobile, toggle } = usePanelCollapsed('qw-feed-collapsed', false)

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 15_000)
    return () => window.clearInterval(t)
  }, [])

  return (
    <aside className={`panel panel-right ${collapsed ? 'is-collapsed' : ''}`}>
      <div className="panel-head">
        <h2>Live Feed</h2>
        <div className="panel-head-trail">
          <span className="badge mono">{isLoading ? '…' : earthquakes.length}</span>
          {isMobile && (
            <button
              type="button"
              className="panel-toggle"
              onClick={toggle}
              aria-expanded={!collapsed}
              aria-controls="feed-body"
              title={collapsed ? 'Expand feed' : 'Collapse feed'}
            >
              <span className="panel-toggle-icon" aria-hidden>
                {collapsed ? '▾' : '▴'}
              </span>
              <span className="panel-toggle-label">{collapsed ? 'Open' : 'Hide'}</span>
            </button>
          )}
        </div>
      </div>

      <div id="feed-body" className="panel-body panel-body-fill" hidden={collapsed}>
        {isLoading ? (
          <FeedSkeleton />
        ) : earthquakes.length === 0 ? (
          <div className="feed-empty-state">
            <div className="empty-icon" aria-hidden>
              ∅
            </div>
            <p className="empty-title">No events to show</p>
            <p className="empty-hint">
              {minMag > 0
                ? `Nothing ≥ M${minMag.toFixed(1)} in this time window. Lower the magnitude filter or widen the range.`
                : 'No earthquakes in the selected time window yet. Try 24h or 7d, or wait for the next poll.'}
            </p>
          </div>
        ) : (
          <ul className="feed-list">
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
                        {q.source === 'emsc' && <span className="src-tag">EMSC</span>}
                        {isNew && <span className="new-tag">NEW</span>}
                      </div>
                    </div>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </aside>
  )
}
