import { useEffect, useMemo, useRef, useState } from 'react'
import { usePanelCollapsed } from '../hooks/usePanelCollapsed'
import type { Earthquake } from '../state/types'
import { formatMag, magClass, relativeTime } from '../utils/format'

type Props = {
  earthquakes: Earthquake[]
  newIds: Set<string>
  selectedId: string | null
  hoverId: string | null
  onSelect: (q: Earthquake) => void
  onHover: (id: string | null) => void
  isLoading: boolean
  minMag: number
  /** Rendered inside the phone bottom sheet, which supplies its own chrome */
  sheetMode?: boolean
}

const ROW_H = 62
const OVERSCAN = 6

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
  hoverId,
  onSelect,
  onHover,
  isLoading,
  minMag,
  sheetMode = false,
}: Props) {
  const [now, setNow] = useState(Date.now())
  // In the phone sheet the tab bar owns show/hide, so the panel never collapses.
  const panel = usePanelCollapsed('qw-feed-collapsed', false)
  const collapsed = sheetMode ? false : panel.collapsed
  const showToggle = !sheetMode && panel.isMobile
  const scrollerRef = useRef<HTMLDivElement>(null)
  const [scrollTop, setScrollTop] = useState(0)
  const [viewportH, setViewportH] = useState(400)

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 15_000)
    return () => window.clearInterval(t)
  }, [])

  useEffect(() => {
    const el = scrollerRef.current
    if (!el) return
    const ro = new ResizeObserver(() => {
      setViewportH(el.clientHeight)
    })
    ro.observe(el)
    setViewportH(el.clientHeight)
    return () => ro.disconnect()
  }, [collapsed, isLoading, earthquakes.length === 0])

  // Virtual window
  const { start, end, topPad } = useMemo(() => {
    const total = earthquakes.length
    const visible = Math.ceil(viewportH / ROW_H) + OVERSCAN * 2
    const startIdx = Math.max(0, Math.floor(scrollTop / ROW_H) - OVERSCAN)
    const endIdx = Math.min(total, startIdx + visible)
    return {
      start: startIdx,
      end: endIdx,
      topPad: startIdx * ROW_H,
    }
  }, [earthquakes.length, scrollTop, viewportH])

  const windowed = useMemo(
    () => earthquakes.slice(start, end),
    [earthquakes, start, end],
  )

  // Scroll selected into view (virtual-aware)
  useEffect(() => {
    const id = selectedId ?? hoverId
    if (!id || !scrollerRef.current) return
    const idx = earthquakes.findIndex((q) => q.id === id)
    if (idx < 0) return
    const el = scrollerRef.current
    const rowTop = idx * ROW_H
    const rowBottom = rowTop + ROW_H
    if (rowTop < el.scrollTop) {
      el.scrollTop = rowTop
    } else if (rowBottom > el.scrollTop + el.clientHeight) {
      el.scrollTop = rowBottom - el.clientHeight
    }
  }, [selectedId, hoverId, earthquakes])

  return (
    <aside
      className={`panel panel-right ${collapsed ? 'is-collapsed' : ''} ${
        sheetMode ? 'in-sheet' : ''
      }`}
    >
      <div className="panel-head">
        <h2>Live Feed</h2>
        <div className="panel-head-trail">
          <span className="badge mono">{isLoading ? '…' : earthquakes.length}</span>
          {showToggle && (
            <button
              type="button"
              className="panel-toggle"
              onClick={panel.toggle}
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
          <div
            className="feed-virtual"
            ref={scrollerRef}
            onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
          >
            <div
              className="feed-virtual-inner"
              style={{ height: earthquakes.length * ROW_H }}
            >
              <ul
                className="feed-list feed-list-virtual"
                style={{ transform: `translateY(${topPad}px)` }}
              >
                {windowed.map((q) => {
                  const isNew = newIds.has(q.id)
                  const isSel = selectedId === q.id
                  const isHover = hoverId === q.id
                  return (
                    <li key={q.id} style={{ height: ROW_H }}>
                      <button
                        type="button"
                        data-quake-id={q.id}
                        className={[
                          'feed-item',
                          isNew ? 'is-new' : '',
                          isSel ? 'is-selected' : '',
                          isHover ? 'is-hover' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        onClick={() => onSelect(q)}
                        onMouseEnter={() => onHover(q.id)}
                        onMouseLeave={() => onHover(null)}
                        onFocus={() => onHover(q.id)}
                        onBlur={() => onHover(null)}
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
                        <span className="feed-chevron" aria-hidden>
                          ›
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          </div>
        )}
      </div>
    </aside>
  )
}
