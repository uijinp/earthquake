import { useCallback, useState } from 'react'
import { EventTicker } from './components/EventTicker'
import { FeedPanel } from './components/FeedPanel'
import { Footer } from './components/Footer'
import { Header } from './components/Header'
import { MobileSheet } from './components/MobileSheet'
import { QuakeMap } from './components/QuakeMap'
import { StatsPanel } from './components/StatsPanel'
import { useIsMobile } from './hooks/useIsMobile'
import { useMobileSheet } from './hooks/useMobileSheet'
import { useEarthquakes } from './state/useEarthquakes'

export default function App() {
  const state = useEarthquakes()
  const [hoverId, setHoverId] = useState<string | null>(null)
  const isMobile = useIsMobile()
  const sheet = useMobileSheet()

  const onHover = useCallback((id: string | null) => {
    setHoverId(id)
  }, [])

  const statsPanel = (
    <StatsPanel
      stats={state.stats}
      filters={state.filters}
      onFiltersChange={state.setFilters}
      earthquakes={state.earthquakes}
      isLoading={state.isInitialLoading}
      sheetMode={isMobile}
    />
  )

  const feedPanel = (
    <FeedPanel
      earthquakes={state.earthquakes}
      newIds={state.newIds}
      selectedId={state.selectedId}
      hoverId={hoverId}
      onSelect={state.selectQuake}
      onHover={onHover}
      isLoading={state.isInitialLoading}
      minMag={state.filters.minMag}
      sheetMode={isMobile}
    />
  )

  return (
    <div className={`app-shell ${state.alert ? 'has-alert' : ''}`}>
      <Header
        status={state.status}
        emscStatus={state.emscStatus}
        alert={state.alert}
        onDismissAlert={state.dismissAlert}
        onFocusAlert={state.focusAlert}
        soundEnabled={state.soundEnabled}
        onToggleSound={() => state.setSoundEnabled((v) => !v)}
        onRefresh={state.refresh}
      />

      <div className={`app-body ${isMobile ? 'is-mobile' : ''}`}>
        {!isMobile && statsPanel}

        <main className="map-area">
          {state.isInitialLoading && (
            <div className="map-loading-overlay" aria-live="polite">
              <div className="map-loading-card">
                <span className="spinner" aria-hidden />
                <span>Acquiring seismic feed…</span>
              </div>
            </div>
          )}
          <QuakeMap
            earthquakes={state.earthquakes}
            selectedId={state.selectedId}
            hoverId={hoverId}
            newIds={state.newIds}
            focusTarget={state.focusTarget}
            onSelect={state.selectQuake}
            onHover={onHover}
            onFocusHandled={state.clearFocus}
          />
          <EventTicker
            earthquakes={state.earthquakes}
            newIds={state.newIds}
            onSelect={state.selectQuake}
          />
        </main>

        {isMobile ? (
          <MobileSheet
            tab={sheet.tab}
            onSelectTab={sheet.selectTab}
            open={sheet.open}
            onToggleOpen={sheet.toggleOpen}
            feedCount={state.earthquakes.length}
            isLoading={state.isInitialLoading}
          >
            {sheet.tab === 'feed' ? feedPanel : statsPanel}
          </MobileSheet>
        ) : (
          feedPanel
        )}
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
