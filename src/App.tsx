import { FeedPanel } from './components/FeedPanel'
import { Footer } from './components/Footer'
import { Header } from './components/Header'
import { QuakeMap } from './components/QuakeMap'
import { StatsPanel } from './components/StatsPanel'
import { useEarthquakes } from './state/useEarthquakes'

export default function App() {
  const state = useEarthquakes()

  return (
    <div className="app-shell">
      <Header
        status={state.status}
        emscStatus={state.emscStatus}
        alert={state.alert}
        onDismissAlert={state.dismissAlert}
        soundEnabled={state.soundEnabled}
        onToggleSound={() => state.setSoundEnabled((v) => !v)}
        onRefresh={state.refresh}
      />

      <div className="app-body">
        <StatsPanel
          stats={state.stats}
          filters={state.filters}
          onFiltersChange={state.setFilters}
          earthquakes={state.earthquakes}
          isLoading={state.isInitialLoading}
        />

        <main className="map-area">
          {state.isInitialLoading && (
            <div className="map-loading-overlay" aria-live="polite">
              <div className="map-loading-card">
                <span className="spinner" aria-hidden />
                <span>Loading USGS feed…</span>
              </div>
            </div>
          )}
          <QuakeMap
            earthquakes={state.earthquakes}
            selectedId={state.selectedId}
            focusTarget={state.focusTarget}
            onSelect={state.selectQuake}
            onFocusHandled={state.clearFocus}
          />
        </main>

        <FeedPanel
          earthquakes={state.earthquakes}
          newIds={state.newIds}
          selectedId={state.selectedId}
          onSelect={state.selectQuake}
          isLoading={state.isInitialLoading}
          minMag={state.filters.minMag}
        />
      </div>

      <Footer
        lastUpdated={state.lastUpdated}
        error={state.error}
        eventCount={state.earthquakes.length}
        emscStatus={state.emscStatus}
      />
    </div>
  )
}
