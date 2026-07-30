import type { Earthquake, Filters, TimeRange } from '../state/types'
import { useAnimatedNumber } from '../hooks/useAnimatedNumber'
import { usePanelCollapsed } from '../hooks/usePanelCollapsed'
import { formatMag, magColor } from '../utils/format'
import { ThreatMeter } from './ThreatMeter'

type Props = {
  stats: { count: number; maxMag: number; m5: number }
  filters: Filters
  onFiltersChange: (f: Filters) => void
  earthquakes: Earthquake[]
  isLoading: boolean
  /** Rendered inside the phone bottom sheet, which supplies its own chrome */
  sheetMode?: boolean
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

function MagHistogram({
  earthquakes,
  activeMin,
  onBinClick,
}: {
  earthquakes: Earthquake[]
  activeMin: number
  onBinClick: (min: number) => void
}) {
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
      className="histogram interactive"
      viewBox={`0 0 ${w} ${h + 22}`}
      role="img"
      aria-label="Magnitude histogram — click a bin to filter"
    >
      {BINS.map((b, i) => {
        const c = counts[i]
        const bh = (c / max) * h
        const x = i * (barW + gap)
        const y = h - bh
        const color = magColor((b.min + Math.min(b.max, 7)) / 2)
        const active =
          activeMin > 0 &&
          (b.min === activeMin || (activeMin >= 6 && b.min >= 6))
        const dimmed = activeMin > 0 && b.max <= activeMin
        return (
          <g
            key={b.label}
            className={`hist-bin ${active ? 'is-active' : ''} ${dimmed ? 'is-dim' : ''}`}
            style={{ cursor: 'pointer' }}
            onClick={() => onBinClick(b.min === 0 ? 0 : b.min)}
          >
            <rect
              x={x}
              y={0}
              width={barW}
              height={h}
              fill="transparent"
            />
            <rect
              x={x}
              y={y}
              width={barW}
              height={Math.max(bh, c > 0 ? 2 : 0)}
              fill={color}
              rx={2}
              opacity={dimmed ? 0.28 : 0.92}
              className="hist-bar"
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

function StatTile({
  label,
  value,
  accent,
  active,
  onClick,
  loading,
}: {
  label: string
  value: string
  accent?: boolean
  active?: boolean
  onClick?: () => void
  loading?: boolean
}) {
  const className = `stat-tile ${accent ? 'accent' : ''} ${active ? 'is-active' : ''} ${onClick ? 'is-clickable' : ''}`
  const body = (
    <>
      <div className="stat-label">{label}</div>
      <div className="stat-value mono">
        {loading ? <span className="skeleton sk-stat" /> : value}
      </div>
    </>
  )
  if (onClick) {
    return (
      <button type="button" className={className} onClick={onClick}>
        {body}
      </button>
    )
  }
  return <div className={className}>{body}</div>
}

export function StatsPanel({
  stats,
  filters,
  onFiltersChange,
  earthquakes,
  isLoading,
  sheetMode = false,
}: Props) {
  // In the phone sheet the tab bar owns show/hide, so the panel never collapses.
  const panel = usePanelCollapsed('qw-overview-collapsed', true)
  const collapsed = sheetMode ? false : panel.collapsed
  const showToggle = !sheetMode && panel.isMobile
  const animCount = useAnimatedNumber(isLoading ? 0 : stats.count)
  const animMax = useAnimatedNumber(isLoading ? 0 : stats.maxMag)
  const animM5 = useAnimatedNumber(isLoading ? 0 : stats.m5)

  return (
    <aside
      className={`panel panel-left ${collapsed ? 'is-collapsed' : ''} ${
        sheetMode ? 'in-sheet' : ''
      }`}
    >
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
          {showToggle && (
            <button
              type="button"
              className="panel-toggle"
              onClick={panel.toggle}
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
        <div className="threat-wrap">
          <ThreatMeter
            maxMag={stats.maxMag}
            m5={stats.m5}
            count={stats.count}
            isLoading={isLoading}
          />
        </div>

        <div className="stat-tiles">
          <StatTile
            label="Events"
            value={Math.round(animCount).toString()}
            loading={isLoading}
            onClick={() => onFiltersChange({ ...filters, minMag: 0 })}
            active={filters.minMag === 0}
          />
          <StatTile
            label="Max Mag"
            value={stats.count ? formatMag(animMax) : '—'}
            loading={isLoading}
          />
          <StatTile
            label="M5+"
            value={Math.round(animM5).toString()}
            accent
            loading={isLoading}
            active={filters.minMag >= 5}
            onClick={() =>
              onFiltersChange({
                ...filters,
                minMag: filters.minMag >= 5 ? 0 : 5,
              })
            }
          />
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
          <p className="filter-hint">
            Click histogram bins or M5+ tile to filter · click Events to reset
            {filters.timeRange === 'week' && (
              <> · 7d uses USGS ≥M2.5 feed (memory-safe)</>
            )}
          </p>
        </section>

        <section className="panel-section">
          <h3>By Magnitude</h3>
          <MagHistogram
            earthquakes={earthquakes}
            activeMin={filters.minMag}
            onBinClick={(min) =>
              onFiltersChange({
                ...filters,
                minMag: filters.minMag === min ? 0 : min,
              })
            }
          />
        </section>
      </div>
    </aside>
  )
}
