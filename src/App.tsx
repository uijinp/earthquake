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
        />

        <main className="map-area">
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
        />
      </div>

      <Footer
        lastUpdated={state.lastUpdated}
        error={state.error}
        eventCount={state.earthquakes.length}
      />
    </div>
  )
}
