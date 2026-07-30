import { useEffect, useState } from 'react'
import { useIsMobile } from '../hooks/useIsMobile'
import type { AlertState, ConnectionStatus, EmscStatus } from '../state/types'
import { formatClock, formatMag } from '../utils/format'

type Props = {
  status: ConnectionStatus
  emscStatus: EmscStatus
  alert: AlertState
  onDismissAlert: () => void
  onFocusAlert: () => void
  soundEnabled: boolean
  onToggleSound: () => void
  onRefresh: () => void
}

function usgsLabel(status: ConnectionStatus): string {
  switch (status) {
    case 'connected':
      return 'USGS'
    case 'loading':
      return 'SYNC'
    case 'error':
      return 'USGS!'
    default:
      return 'IDLE'
  }
}

function emscLabel(status: EmscStatus): string {
  switch (status) {
    case 'live':
      return 'EMSC'
    case 'connecting':
      return 'EMSC…'
    case 'error':
      return 'EMSC!'
    default:
      return 'EMSC'
  }
}

export function Header({
  status,
  emscStatus,
  alert,
  onDismissAlert,
  onFocusAlert,
  soundEnabled,
  onToggleSound,
  onRefresh,
}: Props) {
  const [now, setNow] = useState(Date.now())
  const isMobile = useIsMobile()

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(t)
  }, [])

  return (
    <header className={`app-header ${alert ? 'is-alerting' : ''}`}>
      <div className="header-scan" aria-hidden />
      <div className="brand">
        <span className="brand-mark" aria-hidden />
        <div>
          <div className="brand-title">QUAKE WATCH</div>
          <div className="brand-sub">Global Seismic Operations · SOC</div>
        </div>
      </div>

      <div className="header-clocks">
        <div className="clock">
          <span className="clock-label">UTC</span>
          <span className="clock-value mono">{formatClock(now, 'UTC', isMobile)}</span>
        </div>
        <div className="clock clock-divider" aria-hidden />
        <div className="clock">
          <span className="clock-label">KST</span>
          <span className="clock-value mono">{formatClock(now, 'KST', isMobile)}</span>
        </div>
      </div>

      {alert && (
        <div className="alert-banner" role="alert">
          <span className="alert-pulse" aria-hidden />
          <button
            type="button"
            className="alert-body"
            onClick={onFocusAlert}
            title="Jump to event on map"
          >
            <span className="alert-tag">M{formatMag(alert.mag)}</span>
            <span className="alert-text">{alert.place}</span>
            <span className="alert-jump mono">JUMP →</span>
          </button>
          <button
            type="button"
            className="alert-dismiss"
            onClick={onDismissAlert}
            aria-label="Dismiss alert"
          >
            ×
          </button>
        </div>
      )}

      <div className="header-actions">
        <button
          type="button"
          className={`icon-btn ${soundEnabled ? 'active' : ''}`}
          onClick={onToggleSound}
          title={soundEnabled ? 'Alert sound on' : 'Alert sound off'}
          aria-pressed={soundEnabled}
        >
          {soundEnabled ? '🔊' : '🔇'}
        </button>
        <button type="button" className="icon-btn" onClick={onRefresh} title="Refresh USGS feed">
          ↻
        </button>
        <div className="status-cluster" title={`USGS: ${status} · EMSC: ${emscStatus}`}>
          <div className={`status-led status-${status}`}>
            <span className="led-dot" />
            <span className="led-label mono">{usgsLabel(status)}</span>
          </div>
          <div
            className={`status-led status-emsc-${emscStatus === 'live' ? 'connected' : emscStatus === 'connecting' ? 'loading' : 'error'}`}
          >
            <span className="led-dot" />
            <span className="led-label mono">{emscLabel(emscStatus)}</span>
          </div>
        </div>
      </div>
    </header>
  )
}
