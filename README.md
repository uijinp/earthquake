# Quake Watch

Global real-time earthquake operations dashboard. Dark SOC-style layout with an interactive world map, live event feed, stats, and M5+ alerts.

## Features

- **USGS GeoJSON polling** (60s) as the primary catalog — `1h` / `24h` / `7d`
- **EMSC WebSocket push** for near-realtime inserts/updates (best-effort; app keeps working if the socket drops)
- Map markers sized/colored by magnitude (Esri World Dark Gray basemap via Leaflet)
- Left panel: event counts, max magnitude, M5+, filters, magnitude histogram
- Right panel: live feed with NEW highlight; click flies the map to the event
- Header: UTC/KST clocks, dual connection LEDs (USGS + EMSC), optional alert beep
- **Mobile**: Overview defaults collapsed (more map space); both panels have Open/Hide toggles (preference stored in `localStorage`)

## Stack

- Vite + React + TypeScript
- Leaflet / react-leaflet
- CSS variables (no UI framework)
- Vitest for pure helper tests

## Setup

```bash
npm install
npm run dev
```

```bash
npm test
npm run build
npm run preview   # serve dist locally
```

No API keys or environment variables required. Browser talks directly to public USGS and EMSC endpoints.

## Data sources

| Source | Role | Endpoint |
|---|---|---|
| USGS | Catalog poll | `https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_{hour\|day\|week}.geojson` |
| EMSC SeismicPortal | Realtime push | `wss://www.seismicportal.eu/standing_order/websocket` |

EMSC events are merged into the list when they are not near-duplicates of an existing USGS event (≈3 min / 0.5° / 1 mag).

## Deploy (GitHub Pages)

This repo includes `.github/workflows/deploy.yml`. Build uses a **relative** Vite `base` (`./`) so project sites work without hard-coding the repo name.

1. Push this repo to GitHub (default branch `master` or `main`).
2. **Settings → Pages → Build and deployment → Source**: *GitHub Actions*.
3. Push to the default branch (or run the workflow manually). The action runs tests, builds, and deploys `dist/`.

Other static hosts (Cloudflare Pages, Netlify, etc.): build command `npm run build`, output directory `dist`.

## Project layout

```
src/
  App.tsx
  state/useEarthquakes.ts   # poll + websocket + dedup + alerts
  state/emsc.ts             # EMSC parse + near-duplicate helper
  hooks/usePanelCollapsed.ts
  components/               # Header, map, feed, stats, footer
  styles/theme.css
```

## License

Data © USGS / EMSC. Application code is for this project.
