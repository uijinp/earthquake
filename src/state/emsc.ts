import type { Earthquake } from './types'

export const EMSC_WS_URL = 'wss://www.seismicportal.eu/standing_order/websocket'

/** Reconnect backoff: 1s → 2s → … capped at 60s */
export const EMSC_RECONNECT_MAX_MS = 60_000

type EmscMessage = {
  action?: string
  data?: {
    id?: string
    geometry?: { coordinates?: [number, number, number] }
    properties?: {
      unid?: string
      time?: string
      lat?: number
      lon?: number
      depth?: number
      mag?: number | null
      flynn_region?: string
      auth?: string
    }
  }
}

/**
 * Spatial-temporal near-duplicate check across USGS/EMSC catalogs.
 * ~3 min, ~0.5°, ~1 magnitude unit.
 */
export function isNearDuplicate(a: Earthquake, b: Earthquake): boolean {
  if (Math.abs(a.time - b.time) > 180_000) return false
  if (Math.abs(a.mag - b.mag) > 1.0) return false
  const dlat = a.lat - b.lat
  const dlon = a.lon - b.lon
  return dlat * dlat + dlon * dlon <= 0.5 * 0.5
}

export function parseEmscMessage(raw: string): Earthquake | null {
  let msg: EmscMessage
  try {
    msg = JSON.parse(raw) as EmscMessage
  } catch {
    return null
  }

  const action = msg.action
  if (action !== 'create' && action !== 'update') return null

  const props = msg.data?.properties
  if (!props || props.mag == null || !props.time) return null

  const lat = props.lat ?? msg.data?.geometry?.coordinates?.[1]
  const lon = props.lon ?? msg.data?.geometry?.coordinates?.[0]
  if (lat == null || lon == null || !Number.isFinite(lat) || !Number.isFinite(lon)) {
    return null
  }

  const time = Date.parse(props.time)
  if (!Number.isFinite(time)) return null

  const unid = props.unid ?? msg.data?.id
  if (!unid) return null

  const depthKm =
    props.depth != null && Number.isFinite(props.depth)
      ? Math.abs(props.depth)
      : msg.data?.geometry?.coordinates?.[2] != null
        ? Math.abs(msg.data.geometry.coordinates[2])
        : 0

  const region = props.flynn_region?.trim() || 'Unknown region'
  const place = props.auth ? `${region} (${props.auth})` : region

  return {
    id: `emsc:${unid}`,
    time,
    lat,
    lon,
    depthKm,
    mag: props.mag,
    place,
    url: `https://www.seismicportal.eu/eventdetails.html?unid=${encodeURIComponent(unid)}`,
    source: 'emsc',
  }
}
