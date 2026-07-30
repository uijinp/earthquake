import type { ReactNode } from 'react'
import type { SheetTab } from '../hooks/useMobileSheet'

type Props = {
  tab: SheetTab
  onSelectTab: (t: SheetTab) => void
  open: boolean
  onToggleOpen: () => void
  feedCount: number
  isLoading: boolean
  children: ReactNode
}

/**
 * Phone layout: the map keeps the screen and the panels live in a sheet that
 * peeks from the bottom. Two tabs beat two stacked collapsibles fighting for
 * the same 300px.
 */
export function MobileSheet({
  tab,
  onSelectTab,
  open,
  onToggleOpen,
  feedCount,
  isLoading,
  children,
}: Props) {
  return (
    <section className={`mobile-sheet ${open ? 'is-open' : 'is-peek'}`}>
      <button
        type="button"
        className="sheet-grip"
        onClick={onToggleOpen}
        aria-expanded={open}
        aria-controls="sheet-body"
      >
        <span className="sheet-grip-bar" aria-hidden />
        <span className="sr-only">{open ? 'Collapse panel' : 'Expand panel'}</span>
      </button>

      <div className="sheet-tabs" role="tablist" aria-label="Dashboard panels">
        <button
          type="button"
          role="tab"
          id="sheet-tab-feed"
          aria-selected={tab === 'feed'}
          aria-controls="sheet-body"
          className={`sheet-tab ${tab === 'feed' ? 'is-active' : ''}`}
          onClick={() => onSelectTab('feed')}
        >
          Live Feed
          <span className="sheet-tab-count mono">{isLoading ? '…' : feedCount}</span>
        </button>
        <button
          type="button"
          role="tab"
          id="sheet-tab-overview"
          aria-selected={tab === 'overview'}
          aria-controls="sheet-body"
          className={`sheet-tab ${tab === 'overview' ? 'is-active' : ''}`}
          onClick={() => onSelectTab('overview')}
        >
          Overview
        </button>
      </div>

      <div
        id="sheet-body"
        className="sheet-body"
        role="tabpanel"
        aria-labelledby={tab === 'feed' ? 'sheet-tab-feed' : 'sheet-tab-overview'}
        hidden={!open}
      >
        {children}
      </div>
    </section>
  )
}
