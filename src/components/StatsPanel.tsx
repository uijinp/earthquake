import type { Earthquake, Filters, TimeRange } from '../state/types'
import { usePanelCollapsed } from '../hooks/usePanelCollapsed'
import { formatMag, magColor } from '../utils/format'

type Props = {
  stats: { count: number; maxMag: number; m5: number }
  filters: Filters
  onFiltersChange: (f: Filters) => void
  earthquakes: Earthquake[]
  isLoading: boolean
}

const RANGES: { id: TimeRange; label: string }[] = [
  { id: 'hour', label: '1h' },
  { id: 'day', label: '24h' },
  { id: 'week', label: '7d' },
]

const BINS = [
  { label: '<2', min: 0, max: 2 },
  { label: '2–3', min: 2, max: 3 },
  { label: '3–4', min: 3, max: 4 },
  { label: '4–5', min: 4, max: 5 },
  { label: '5–6', min: 5, max: 6 },
  { label: '6+', min: 6, max: 99 },
]

function MagHistogram({ earthquakes }: { earthquakes: Earthquake[] }) {
  const counts = BINS.map((b) =>
    earthquakes.filter((q) => q.mag >= b.min && q.mag < b.max).length,
  )
  const max = Math.max(1, ...counts)
  const h = 88
  const barW = 28
  const gap = 10
  const w = BINS.length * (barW + gap)

  return (
    <svg
      className="histogram"
      viewBox={`0 0 ${w} ${h + 22}`}
      role="img"
      aria-label="Magnitude histogram"
    >
      {BINS.map((b, i) => {
        const c = counts[i]
        const bh = (c / max) * h
        const x = i * (barW + gap)
        const y = h - bh
        const color = magColor((b.min + Math.min(b.max, 7)) / 2)
        return (
          <g key={b.label}>
            <rect
              x={x}
              y={y}
              width={barW}
              height={Math.max(bh, c > 0 ? 2 : 0)}
              fill={color}
              rx={2}
              opacity={0.9}
            />
            <text x={x + barW / 2} y={h + 14} textAnchor="middle" className="hist-label">
              {b.label}
            </text>
            {c > 0 && (
              <text x={x + barW / 2} y={y - 4} textAnchor="middle" className="hist-count">
                {c}
              </text>
            )}
          </g>
        )
      })}
    </svg>
  )
}

export function StatsPanel({
  stats,
  filters,
  onFiltersChange,
  earthquakes,
  isLoading,
}: Props) {
  // Mobile default: collapsed so the map keeps vertical space
  const { collapsed, isMobile, toggle } = usePanelCollapsed('qw-overview-collapsed', true)

  return (
    <aside className={`panel panel-left ${collapsed ? 'is-collapsed' : ''}`}>
      <div className="panel-head">
        <h2>Overview</h2>
        <div className="panel-head-trail">
          {collapsed && !isLoading && (
            <span className="panel-summary mono" title="Events · max mag · M5+">
              {stats.count}
              <span className="panel-summary-sep">·</span>
              max {stats.count ? formatMag(stats.maxMag) : '—'}
              <span className="panel-summary-sep">·</span>
              M5+ {stats.m5}
            </span>
          )}
          {isMobile && (
            <button
              type="button"
              className="panel-toggle"
              onClick={toggle}
              aria-expanded={!collapsed}
              aria-controls="overview-body"
              title={collapsed ? 'Expand overview' : 'Collapse overview'}
            >
              <span className="panel-toggle-icon" aria-hidden>
                {collapsed ? '▾' : '▴'}
              </span>
              <span className="panel-toggle-label">{collapsed ? 'Open' : 'Hide'}</span>
            </button>
          )}
        </div>
      </div>

      <div id="overview-body" className="panel-body" hidden={collapsed}>
        <div className="stat-tiles">
          <div className="stat-tile">
            <div className="stat-label">Events</div>
            <div className="stat-value mono">
              {isLoading ? <span className="skeleton sk-stat" /> : stats.count}
            </div>
          </div>
          <div className="stat-tile">
            <div className="stat-label">Max Mag</div>
            <div className="stat-value mono">
              {isLoading ? (
                <span className="skeleton sk-stat" />
              ) : stats.count ? (
                formatMag(stats.maxMag)
              ) : (
                '—'
              )}
            </div>
          </div>
          <div className="stat-tile accent">
            <div className="stat-label">M5+</div>
            <div className="stat-value mono">
              {isLoading ? <span className="skeleton sk-stat" /> : stats.m5}
            </div>
          </div>
        </div>

        <section className="panel-section">
          <h3>Filters</h3>
          <label className="filter-row">
            <span>Min magnitude · {filters.minMag.toFixed(1)}</span>
            <input
              type="range"
              min={0}
              max={7}
              step={0.1}
              value={filters.minMag}
              onChange={(e) =>
                onFiltersChange({ ...filters, minMag: Number(e.target.value) })
              }
            />
          </label>
          <div className="range-toggle" role="group" aria-label="Time range">
            {RANGES.map((r) => (
              <button
                key={r.id}
                type="button"
                className={filters.timeRange === r.id ? 'active' : ''}
                onClick={() => onFiltersChange({ ...filters, timeRange: r.id })}
              >
                {r.label}
              </button>
            ))}
          </div>
        </section>

        <section className="panel-section">
          <h3>By Magnitude</h3>
          <MagHistogram earthquakes={earthquakes} />
        </section>
      </div>
    </aside>
  )
}
