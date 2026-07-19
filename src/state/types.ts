export type Earthquake = {
  id: string
  time: number
  lat: number
  lon: number
  depthKm: number
  mag: number
  place: string
  url: string
  source: 'usgs' | 'emsc'
}

export type TimeRange = 'hour' | 'day' | 'week'

export type Filters = {
  minMag: number
  timeRange: TimeRange
}

/** USGS poll / overall data path */
export type ConnectionStatus = 'idle' | 'loading' | 'connected' | 'error'

/** EMSC realtime push channel */
export type EmscStatus = 'connecting' | 'live' | 'error' | 'off'

export type AlertState = {
  id: string
  mag: number
  place: string
  time: number
  lat: number
  lon: number
} | null
