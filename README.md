# Quake Watch

Global real-time earthquake operations dashboard. Dark SOC-style layout with an interactive world map, live event feed, stats, and M5+ alerts.

## Features

- **USGS GeoJSON polling** (60s) as the primary catalog — `1h` / `24h` / `7d`
- **EMSC WebSocket push** for near-realtime inserts/updates (best-effort; app keeps working if the socket drops)
- Map markers sized/colored by magnitude (CARTO dark tiles via Leaflet)
- Left panel: event counts, max magnitude, M5+, filters, magnitude histogram
- Right panel: live feed with NEW highlight; click flies the map to the event
- Header: UTC/KST clocks, dual connection LEDs (USGS + EMSC), optional alert beep

## Stack

- Vite + React + TypeScript
- Leaflet / react-leaflet
- CSS variables (no UI framework)

## Setup

```bash
npm install
npm run dev
```

Build:

```bash
npm run build
```

No API keys or environment variables required. Browser talks directly to public USGS and EMSC endpoints.

## Data sources

| Source | Role | Endpoint |
|---|---|---|
| USGS | Catalog poll | `https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_{hour\|day\|week}.geojson` |
| EMSC SeismicPortal | Realtime push | `wss://www.seismicportal.eu/standing_order/websocket` |

EMSC events are merged into the list when they are not near-duplicates of an existing USGS event (≈3 min / 0.5° / 1 mag).

## Project layout

```
src/
  App.tsx
  state/useEarthquakes.ts   # poll + websocket + dedup + alerts
  state/emsc.ts             # EMSC parse + near-duplicate helper
  components/               # Header, map, feed, stats, footer
  styles/theme.css
```

## License

Data © USGS / EMSC. Application code is for this project.
