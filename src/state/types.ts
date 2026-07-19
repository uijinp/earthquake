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

export type ConnectionStatus = 'idle' | 'loading' | 'connected' | 'error'

export type AlertState = {
  id: string
  mag: number
  place: string
  time: number
} | null
