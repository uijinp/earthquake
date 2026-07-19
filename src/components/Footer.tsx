import { formatTime } from '../utils/format'

type Props = {
  lastUpdated: number | null
  error: string | null
  eventCount: number
}

export function Footer({ lastUpdated, error, eventCount }: Props) {
  return (
    <footer className="app-footer">
      <span>
        Data: <a href="https://earthquake.usgs.gov/" target="_blank" rel="noreferrer">USGS</a>
        {' · '}
        tiles: CARTO dark
      </span>
      <span className="mono footer-meta">
        {error ? (
          <span className="err">Error: {error}</span>
        ) : (
          <>
            showing {eventCount}
            {lastUpdated != null && <> · updated {formatTime(lastUpdated, 'UTC')}</>}
          </>
        )}
      </span>
    </footer>
  )
}
