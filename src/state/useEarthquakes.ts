import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type {
  AlertState,
  ConnectionStatus,
  Earthquake,
  Filters,
  TimeRange,
} from './types'

const USGS_FEEDS: Record<TimeRange, string> = {
  hour: 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_hour.geojson',
  day: 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson',
  week: 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_week.geojson',
}

const POLL_MS = 60_000
const ALERT_MAG = 5.0

type UsgsFeature = {
  id: string
  geometry?: { coordinates?: [number, number, number] }
  properties?: {
    mag?: number | null
    place?: string | null
    time?: number | null
    url?: string | null
  }
}

type UsgsResponse = {
  features?: UsgsFeature[]
}

function normalizeFeature(f: UsgsFeature): Earthquake | null {
  const coords = f.geometry?.coordinates
  const props = f.properties
  if (!coords || !props || props.mag == null || props.time == null) return null
  const [lon, lat, depth] = coords
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null
  return {
    id: f.id,
    time: props.time,
    lat,
    lon,
    depthKm: Number.isFinite(depth) ? depth : 0,
    mag: props.mag,
    place: props.place ?? 'Unknown location',
    url: props.url ?? '',
    source: 'usgs',
  }
}

function playAlertBeep() {
  try {
    const ctx = new AudioContext()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.value = 880
    gain.gain.value = 0.08
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35)
    osc.stop(ctx.currentTime + 0.4)
    osc.onended = () => void ctx.close()
  } catch {
    // Audio may be blocked until user gesture — ignore
  }
}

export function useEarthquakes() {
  const [filters, setFilters] = useState<Filters>({ minMag: 0, timeRange: 'day' })
  const [raw, setRaw] = useState<Earthquake[]>([])
  const [status, setStatus] = useState<ConnectionStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const [lastUpdated, setLastUpdated] = useState<number | null>(null)
  const [newIds, setNewIds] = useState<Set<string>>(new Set())
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [focusTarget, setFocusTarget] = useState<Earthquake | null>(null)
  const [alert, setAlert] = useState<AlertState>(null)
  const [soundEnabled, setSoundEnabled] = useState(false)

  const knownIdsRef = useRef<Set<string>>(new Set())
  const initialLoadRef = useRef(true)
  const soundEnabledRef = useRef(soundEnabled)
  soundEnabledRef.current = soundEnabled

  const fetchFeed = useCallback(async (timeRange: TimeRange, signal?: AbortSignal) => {
    setStatus((s) => (s === 'connected' ? s : 'loading'))
    try {
      const res = await fetch(USGS_FEEDS[timeRange], { signal })
      if (!res.ok) throw new Error(`USGS HTTP ${res.status}`)
      const data = (await res.json()) as UsgsResponse
      const list: Earthquake[] = []
      for (const f of data.features ?? []) {
        const q = normalizeFeature(f)
        if (q) list.push(q)
      }
      list.sort((a, b) => b.time - a.time)

      const nextIds = new Set(list.map((q) => q.id))
      const fresh: Earthquake[] = []
      if (!initialLoadRef.current) {
        for (const q of list) {
          if (!knownIdsRef.current.has(q.id)) fresh.push(q)
        }
      }

      knownIdsRef.current = nextIds
      initialLoadRef.current = false
      setRaw(list)
      setLastUpdated(Date.now())
      setStatus('connected')
      setError(null)

      if (fresh.length > 0) {
        setNewIds((prev) => {
          const n = new Set(prev)
          for (const q of fresh) n.add(q.id)
          return n
        })
        // Clear highlight after a few seconds
        window.setTimeout(() => {
          setNewIds((prev) => {
            const n = new Set(prev)
            for (const q of fresh) n.delete(q.id)
            return n
          })
        }, 12_000)

        const big = fresh
          .filter((q) => q.mag >= ALERT_MAG)
          .sort((a, b) => b.mag - a.mag)[0]
        if (big) {
          setAlert({ id: big.id, mag: big.mag, place: big.place, time: big.time })
          setFocusTarget(big)
          setSelectedId(big.id)
          if (soundEnabledRef.current) playAlertBeep()
        }
      }
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
      setStatus('error')
      setError(e instanceof Error ? e.message : 'Fetch failed')
    }
  }, [])

  // Reset known set when time range changes so we don't false-alert on feed swap
  useEffect(() => {
    knownIdsRef.current = new Set()
    initialLoadRef.current = true
    const ac = new AbortController()
    void fetchFeed(filters.timeRange, ac.signal)
    const timer = window.setInterval(() => {
      void fetchFeed(filters.timeRange)
    }, POLL_MS)
    return () => {
      ac.abort()
      window.clearInterval(timer)
    }
  }, [filters.timeRange, fetchFeed])

  const earthquakes = useMemo(
    () => raw.filter((q) => q.mag >= filters.minMag),
    [raw, filters.minMag],
  )

  const stats = useMemo(() => {
    const count = earthquakes.length
    const maxMag = count ? Math.max(...earthquakes.map((q) => q.mag)) : 0
    const m5 = earthquakes.filter((q) => q.mag >= 5).length
    return { count, maxMag, m5 }
  }, [earthquakes])

  const dismissAlert = useCallback(() => setAlert(null), [])

  const selectQuake = useCallback((q: Earthquake) => {
    setSelectedId(q.id)
    setFocusTarget(q)
  }, [])

  const clearFocus = useCallback(() => setFocusTarget(null), [])

  return {
    earthquakes,
    filters,
    setFilters,
    status,
    error,
    lastUpdated,
    newIds,
    selectedId,
    setSelectedId,
    focusTarget,
    clearFocus,
    selectQuake,
    alert,
    dismissAlert,
    soundEnabled,
    setSoundEnabled,
    stats,
    refresh: () => void fetchFeed(filters.timeRange),
  }
}

export type EarthquakeState = ReturnType<typeof useEarthquakes>
