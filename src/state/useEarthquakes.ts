import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  EMSC_RECONNECT_MAX_MS,
  EMSC_WS_URL,
  isNearDuplicate,
  parseEmscMessage,
} from './emsc'
import type {
  AlertState,
  ConnectionStatus,
  Earthquake,
  EmscStatus,
  Filters,
  TimeRange,
} from './types'

const USGS_BASE = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary'

/** Week floor — all_week is ~2k+ events and very heavy in the browser */
export const WEEK_MIN_MAG_FLOOR = 2.5

/**
 * Pick the lightest USGS feed that still covers the active filter.
 * Prefer magnitude-threshold feeds over all_* for day/week.
 */
export function pickUsgsFeedUrl(timeRange: TimeRange, minMag: number): string {
  if (timeRange === 'hour') {
    return `${USGS_BASE}/all_hour.geojson`
  }
  if (timeRange === 'day') {
    if (minMag >= 4.5) return `${USGS_BASE}/4.5_day.geojson`
    if (minMag >= 2.5) return `${USGS_BASE}/2.5_day.geojson`
    return `${USGS_BASE}/all_day.geojson`
  }
  // week: never all_week
  if (minMag >= 4.5) return `${USGS_BASE}/4.5_week.geojson`
  return `${USGS_BASE}/2.5_week.geojson`
}

export function normalizeFilters(f: Filters): Filters {
  if (f.timeRange === 'week' && f.minMag < WEEK_MIN_MAG_FLOOR) {
    return { ...f, minMag: WEEK_MIN_MAG_FLOOR }
  }
  return f
}

const TIME_RANGE_MS: Record<TimeRange, number> = {
  hour: 60 * 60 * 1000,
  day: 24 * 60 * 60 * 1000,
  week: 7 * 24 * 60 * 60 * 1000,
}

const POLL_MS = 60_000
const ALERT_MAG = 5.0
const NEW_HIGHLIGHT_MS = 12_000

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

function normalizeUsgsFeature(f: UsgsFeature): Earthquake | null {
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

function withinRange(q: Earthquake, timeRange: TimeRange, now = Date.now()): boolean {
  return now - q.time <= TIME_RANGE_MS[timeRange]
}

function mergeCatalogs(usgs: Earthquake[], emsc: Earthquake[]): Earthquake[] {
  const merged = [...usgs]
  for (const e of emsc) {
    if (!usgs.some((u) => isNearDuplicate(u, e))) {
      merged.push(e)
    }
  }
  merged.sort((a, b) => b.time - a.time)
  return merged
}

export function useEarthquakes() {
  const [filters, setFiltersState] = useState<Filters>({ minMag: 0, timeRange: 'day' })
  const [usgsQuakes, setUsgsQuakes] = useState<Earthquake[]>([])
  const [emscQuakes, setEmscQuakes] = useState<Earthquake[]>([])
  const [status, setStatus] = useState<ConnectionStatus>('idle')
  const [emscStatus, setEmscStatus] = useState<EmscStatus>('connecting')
  const [error, setError] = useState<string | null>(null)
  const [lastUpdated, setLastUpdated] = useState<number | null>(null)
  const [newIds, setNewIds] = useState<Set<string>>(new Set())
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [focusTarget, setFocusTarget] = useState<Earthquake | null>(null)
  const [alert, setAlert] = useState<AlertState>(null)
  const [soundEnabled, setSoundEnabled] = useState(false)

  const knownIdsRef = useRef<Set<string>>(new Set())
  const initialUsgsLoadRef = useRef(true)
  const soundEnabledRef = useRef(soundEnabled)
  const filtersRef = useRef(filters)
  const usgsRef = useRef(usgsQuakes)
  const emscRef = useRef(emscQuakes)
  const highlightTimersRef = useRef<Set<number>>(new Set())

  const setFilters = useCallback((f: Filters) => {
    setFiltersState(normalizeFilters(f))
  }, [])

  soundEnabledRef.current = soundEnabled
  filtersRef.current = filters
  usgsRef.current = usgsQuakes
  emscRef.current = emscQuakes

  // Clear NEW-highlight timers on unmount (issue #2)
  useEffect(() => {
    const timers = highlightTimersRef.current
    return () => {
      for (const id of timers) window.clearTimeout(id)
      timers.clear()
    }
  }, [])

  const markNewAndMaybeAlert = useCallback((fresh: Earthquake[]) => {
    if (fresh.length === 0) return

    setNewIds((prev) => {
      const n = new Set(prev)
      for (const q of fresh) n.add(q.id)
      return n
    })

    const timer = window.setTimeout(() => {
      highlightTimersRef.current.delete(timer)
      setNewIds((prev) => {
        const n = new Set(prev)
        for (const q of fresh) n.delete(q.id)
        return n
      })
    }, NEW_HIGHLIGHT_MS)
    highlightTimersRef.current.add(timer)

    const big = fresh
      .filter((q) => q.mag >= ALERT_MAG)
      .sort((a, b) => b.mag - a.mag)[0]
    if (big) {
      // Alert banner + selection only — do NOT auto flyTo.
      // Auto-fly was yanking the map every poll (e.g. toward Indian Ocean).
      setAlert({
        id: big.id,
        mag: big.mag,
        place: big.place,
        time: big.time,
        lat: big.lat,
        lon: big.lon,
      })
      setSelectedId(big.id)
      if (soundEnabledRef.current) playAlertBeep()
    }
  }, [])

  const fetchFeed = useCallback(
    async (timeRange: TimeRange, minMag: number, signal?: AbortSignal) => {
      setStatus((s) => (s === 'connected' ? s : 'loading'))
      try {
        const url = pickUsgsFeedUrl(timeRange, minMag)
        const res = await fetch(url, { signal })
        if (!res.ok) throw new Error(`USGS HTTP ${res.status}`)
        const data = (await res.json()) as UsgsResponse
        const list: Earthquake[] = []
        for (const f of data.features ?? []) {
          const q = normalizeUsgsFeature(f)
          if (q) list.push(q)
        }
        list.sort((a, b) => b.time - a.time)

        const fresh: Earthquake[] = []
        if (!initialUsgsLoadRef.current) {
          // Compute pool once (issue #3 — avoid O(n²) merge per candidate)
          const pool = mergeCatalogs(usgsRef.current, emscRef.current)
          for (const q of list) {
            if (knownIdsRef.current.has(q.id)) continue
            if (pool.some((x) => isNearDuplicate(x, q))) {
              knownIdsRef.current.add(q.id)
              continue
            }
            fresh.push(q)
          }
        }

        for (const q of list) knownIdsRef.current.add(q.id)
        initialUsgsLoadRef.current = false
        setUsgsQuakes(list)
        // Drop EMSC extras that now match USGS or fell outside the window
        setEmscQuakes((prev) =>
          prev.filter(
            (e) =>
              withinRange(e, timeRange) && !list.some((u) => isNearDuplicate(u, e)),
          ),
        )
        setLastUpdated(Date.now())
        setStatus('connected')
        setError(null)
        markNewAndMaybeAlert(fresh)
      } catch (e) {
        if ((e as Error).name === 'AbortError') return
        setStatus('error')
        setError(e instanceof Error ? e.message : 'Fetch failed')
      }
    },
    [markNewAndMaybeAlert],
  )

  // USGS polling — primary catalog (re-fetch when range or mag floor feed changes)
  const feedKey = pickUsgsFeedUrl(filters.timeRange, filters.minMag)
  useEffect(() => {
    knownIdsRef.current = new Set()
    initialUsgsLoadRef.current = true
    setEmscQuakes([])
    const ac = new AbortController()
    const { timeRange, minMag } = filtersRef.current
    void fetchFeed(timeRange, minMag, ac.signal)
    const timer = window.setInterval(() => {
      const f = filtersRef.current
      void fetchFeed(f.timeRange, f.minMag)
    }, POLL_MS)
    return () => {
      ac.abort()
      window.clearInterval(timer)
    }
  }, [feedKey, fetchFeed])

  // EMSC WebSocket — realtime push (best-effort; app works without it)
  useEffect(() => {
    let closed = false
    let ws: WebSocket | null = null
    let retry = 0
    let reconnectTimer: number | undefined

    const scheduleReconnect = () => {
      if (closed) return
      const delay = Math.min(EMSC_RECONNECT_MAX_MS, 1000 * 2 ** retry)
      retry += 1
      setEmscStatus('error')
      reconnectTimer = window.setTimeout(connect, delay)
    }

    const handleMessage = (raw: string) => {
      const q = parseEmscMessage(raw)
      if (!q) return

      const range = filtersRef.current.timeRange
      if (!withinRange(q, range)) {
        knownIdsRef.current.add(q.id)
        return
      }

      // Issue #1: apply EMSC updates when this event is already in the EMSC list
      const existing = emscRef.current.find((e) => e.id === q.id)
      if (existing) {
        setEmscQuakes((prev) =>
          prev
            .map((e) => (e.id === q.id ? q : e))
            .filter((e) => withinRange(e, range)),
        )
        setLastUpdated(Date.now())
        // No re-alert on routine revisions; only if mag newly crosses M5+
        if (existing.mag < ALERT_MAG && q.mag >= ALERT_MAG) {
          markNewAndMaybeAlert([q])
        }
        return
      }

      // Known but not in EMSC list (e.g. absorbed as USGS near-dup) → skip
      if (knownIdsRef.current.has(q.id)) return

      const pool = mergeCatalogs(usgsRef.current, emscRef.current)
      if (pool.some((x) => isNearDuplicate(x, q))) {
        knownIdsRef.current.add(q.id)
        return
      }

      knownIdsRef.current.add(q.id)
      setEmscQuakes((prev) => {
        const without = prev.filter((e) => e.id !== q.id)
        return [q, ...without].filter((e) => withinRange(e, range))
      })
      setLastUpdated(Date.now())
      markNewAndMaybeAlert([q])
    }

    function connect() {
      if (closed) return
      setEmscStatus('connecting')
      try {
        ws = new WebSocket(EMSC_WS_URL)
      } catch {
        scheduleReconnect()
        return
      }

      ws.onopen = () => {
        retry = 0
        setEmscStatus('live')
      }
      ws.onmessage = (ev) => {
        handleMessage(String(ev.data))
      }
      ws.onerror = () => {
        // Browser fires close after error; reconnect there
      }
      ws.onclose = () => {
        if (!closed) scheduleReconnect()
      }
    }

    connect()

    return () => {
      closed = true
      if (reconnectTimer != null) window.clearTimeout(reconnectTimer)
      if (ws) {
        ws.onclose = null
        ws.close()
      }
      setEmscStatus('off')
    }
  }, [markNewAndMaybeAlert])

  const raw = useMemo(
    () => mergeCatalogs(usgsQuakes, emscQuakes),
    [usgsQuakes, emscQuakes],
  )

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
    // New object each time so FocusController re-fires even for same id
    setFocusTarget({ ...q })
  }, [])

  const focusAlert = useCallback(() => {
    setAlert((current) => {
      if (!current) return current
      setSelectedId(current.id)
      setFocusTarget({
        id: current.id,
        time: current.time,
        lat: current.lat,
        lon: current.lon,
        depthKm: 0,
        mag: current.mag,
        place: current.place,
        url: '',
        source: 'usgs',
      })
      return current
    })
  }, [])

  const clearFocus = useCallback(() => setFocusTarget(null), [])

  const isInitialLoading = status === 'loading' && usgsQuakes.length === 0

  return {
    earthquakes,
    filters,
    setFilters,
    status,
    emscStatus,
    error,
    lastUpdated,
    newIds,
    selectedId,
    setSelectedId,
    focusTarget,
    clearFocus,
    selectQuake,
    focusAlert,
    alert,
    dismissAlert,
    soundEnabled,
    setSoundEnabled,
    stats,
    isInitialLoading,
    refresh: () => void fetchFeed(filters.timeRange, filters.minMag),
  }
}

export type EarthquakeState = ReturnType<typeof useEarthquakes>
