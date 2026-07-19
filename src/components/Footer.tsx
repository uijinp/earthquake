import type { EmscStatus } from '../state/types'
import { formatTime } from '../utils/format'

type Props = {
  lastUpdated: number | null
  error: string | null
  eventCount: number
  emscStatus: EmscStatus
}

function emscText(status: EmscStatus): string {
  switch (status) {
    case 'live':
      return 'EMSC push live'
    case 'connecting':
      return 'EMSC connecting…'
    case 'error':
      return 'EMSC offline (USGS poll only)'
    default:
      return 'EMSC off'
  }
}

export function Footer({ lastUpdated, error, eventCount, emscStatus }: Props) {
  return (
    <footer className="app-footer">
      <span className="footer-sources">
        Data:{' '}
        <a href="https://earthquake.usgs.gov/" target="_blank" rel="noreferrer">
          USGS
        </a>
        {' · '}
        <a href="https://www.seismicportal.eu/" target="_blank" rel="noreferrer">
          EMSC
        </a>
        {' · '}
        tiles: Esri Dark Gray
      </span>
      <span className="mono footer-meta">
        {error ? (
          <span className="err">Error: {error}</span>
        ) : (
          <>
            showing {eventCount}
            {lastUpdated != null && <> · updated {formatTime(lastUpdated, 'UTC')}</>}
            <span className="footer-sep">·</span>
            <span className={emscStatus === 'live' ? 'ok' : emscStatus === 'error' ? 'warn' : ''}>
              {emscText(emscStatus)}
            </span>
          </>
        )}
      </span>
    </footer>
  )
}
