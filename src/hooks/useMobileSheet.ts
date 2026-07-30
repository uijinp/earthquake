import { useEffect, useState } from 'react'

export type SheetTab = 'feed' | 'overview'

const TAB_KEY = 'qw-sheet-tab'
const OPEN_KEY = 'qw-sheet-open'

function readStored<T extends string>(key: string, allowed: T[], fallback: T): T {
  try {
    const v = localStorage.getItem(key)
    return allowed.includes(v as T) ? (v as T) : fallback
  } catch {
    return fallback
  }
}

function persist(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // private mode / quota — state still works for this session
  }
}

/** Sheet tab + open state, persisted so a reload keeps the phone layout put. */
export function useMobileSheet() {
  const [tab, setTab] = useState<SheetTab>('feed')
  const [open, setOpen] = useState(true)

  useEffect(() => {
    setTab(readStored<SheetTab>(TAB_KEY, ['feed', 'overview'], 'feed'))
    setOpen(readStored(OPEN_KEY, ['0', '1'], '1') === '1')
  }, [])

  return {
    tab,
    open,
    selectTab: (next: SheetTab) => {
      setTab(next)
      persist(TAB_KEY, next)
      // Tapping a tab while peeking should reveal it, never hide it
      setOpen(true)
      persist(OPEN_KEY, '1')
    },
    toggleOpen: () =>
      setOpen((prev) => {
        persist(OPEN_KEY, prev ? '0' : '1')
        return !prev
      }),
  }
}
