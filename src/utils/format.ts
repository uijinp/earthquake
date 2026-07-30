import type { Earthquake } from '../state/types'

export function magClass(mag: number): string {
  if (mag >= 6) return 'mag-extreme'
  if (mag >= 5) return 'mag-high'
  if (mag >= 3) return 'mag-mid'
  return 'mag-low'
}

export function magColor(mag: number): string {
  if (mag >= 6) return '#ff5c5c'
  if (mag >= 5) return '#ff9f43'
  if (mag >= 3) return '#f5c542'
  return '#3ecf8e'
}

/** Radius in map pixels — mild exponential scale */
export function magRadius(mag: number): number {
  const m = Math.max(0, mag)
  return Math.max(4, Math.min(28, 3 + Math.pow(m, 1.45) * 1.6))
}

export function formatMag(mag: number): string {
  return mag.toFixed(1)
}

export function formatDepth(km: number): string {
  return `${km.toFixed(1)} km`
}

export function formatTime(ms: number, tz: 'UTC' | 'KST' = 'UTC'): string {
  const d = new Date(ms)
  if (tz === 'KST') {
    return d.toLocaleString('ko-KR', {
      timeZone: 'Asia/Seoul',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    })
  }
  return d.toLocaleString('en-GB', {
    timeZone: 'UTC',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }) + ' UTC'
}

/** `compact` drops seconds — phone headers have no room for a ticking third field. */
export function formatClock(
  now: number,
  tz: 'UTC' | 'KST',
  compact = false,
): string {
  const d = new Date(now)
  const opts: Intl.DateTimeFormatOptions = {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    ...(compact ? {} : { second: '2-digit' }),
  }
  if (tz === 'KST') {
    return d.toLocaleTimeString('ko-KR', { ...opts, timeZone: 'Asia/Seoul' })
  }
  return d.toLocaleTimeString('en-GB', { ...opts, timeZone: 'UTC' }) + ' UTC'
}

export function relativeTime(ms: number, now = Date.now()): string {
  const sec = Math.max(0, Math.floor((now - ms) / 1000))
  if (sec < 60) return `${sec}s ago`
  const min = Math.floor(sec / 60)
  if (min < 60) return `${min}m ago`
  const hr = Math.floor(min / 60)
  if (hr < 48) return `${hr}h ago`
  const day = Math.floor(hr / 24)
  return `${day}d ago`
}

export function isRecent(q: Earthquake, withinMs = 60 * 60 * 1000): boolean {
  return Date.now() - q.time <= withinMs
}

/**
 * Place a longitude on the world-copy nearest to the current map center.
 * Fixes "Asia + Americas not on same view" when the antimeridian is crossed.
 */
export function wrapLonToView(lon: number, viewCenterLon: number): number {
  let x = lon
  while (x - viewCenterLon > 180) x -= 360
  while (x - viewCenterLon < -180) x += 360
  return x
}

/**
 * Fold a longitude back into [-180, 180). Map *centers* must stay in-world:
 * Leaflet places wrapped tiles against an out-of-world pixel origin, which
 * strands the basemap off-screen.
 */
export function normalizeLon(lon: number): number {
  return ((((lon + 180) % 360) + 360) % 360) - 180
}
