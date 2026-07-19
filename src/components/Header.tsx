import { useEffect, useState } from 'react'
import type { AlertState, ConnectionStatus } from '../state/types'
import { formatClock, formatMag } from '../utils/format'

type Props = {
  status: ConnectionStatus
  alert: AlertState
  onDismissAlert: () => void
  soundEnabled: boolean
  onToggleSound: () => void
  onRefresh: () => void
}

function statusLabel(status: ConnectionStatus): string {
  switch (status) {
    case 'connected':
      return 'LIVE'
    case 'loading':
      return 'SYNC'
    case 'error':
      return 'ERR'
    default:
      return 'IDLE'
  }
}

export function Header({
  status,
  alert,
  onDismissAlert,
  soundEnabled,
  onToggleSound,
  onRefresh,
}: Props) {
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(t)
  }, [])

  return (
    <header className="app-header">
      <div className="brand">
        <span className="brand-mark" aria-hidden />
        <div>
          <div className="brand-title">QUAKE WATCH</div>
          <div className="brand-sub">Global Seismic Operations</div>
        </div>
      </div>

      <div className="header-clocks">
        <div className="clock">
          <span className="clock-label">UTC</span>
          <span className="clock-value mono">{formatClock(now, 'UTC')}</span>
        </div>
        <div className="clock">
          <span className="clock-label">KST</span>
          <span className="clock-value mono">{formatClock(now, 'KST')}</span>
        </div>
      </div>

      {alert && (
        <div className="alert-banner" role="alert">
          <span className="alert-tag">M{formatMag(alert.mag)}</span>
          <span className="alert-text">{alert.place}</span>
          <button type="button" className="alert-dismiss" onClick={onDismissAlert} aria-label="Dismiss">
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
        >
          {soundEnabled ? '🔊' : '🔇'}
        </button>
        <button type="button" className="icon-btn" onClick={onRefresh} title="Refresh now">
          ↻
        </button>
        <div className={`status-led status-${status}`} title={status}>
          <span className="led-dot" />
          <span className="led-label mono">{statusLabel(status)}</span>
        </div>
      </div>
    </header>
  )
}
