import { useCallback, useEffect, useState } from 'react'

const MOBILE_MQ = '(max-width: 960px)'

/**
 * Mobile-only panel collapse with localStorage persistence.
 * On desktop (≥961px) always reports expanded.
 */
export function usePanelCollapsed(
  storageKey: string,
  defaultMobileCollapsed = true,
) {
  const [isMobile, setIsMobile] = useState(false)
  const [collapsed, setCollapsed] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia(MOBILE_MQ)

    const sync = () => {
      const mobile = mq.matches
      setIsMobile(mobile)
      if (!mobile) {
        setCollapsed(false)
        return
      }
      const saved = localStorage.getItem(storageKey)
      if (saved === '1') setCollapsed(true)
      else if (saved === '0') setCollapsed(false)
      else setCollapsed(defaultMobileCollapsed)
    }

    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [storageKey, defaultMobileCollapsed])

  const toggle = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev
      try {
        localStorage.setItem(storageKey, next ? '1' : '0')
      } catch {
        // private mode / quota — ignore
      }
      return next
    })
  }, [storageKey])

  return {
    /** true only when mobile and user/default says collapsed */
    collapsed: isMobile && collapsed,
    isMobile,
    toggle,
  }
}
