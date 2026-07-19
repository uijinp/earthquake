import { describe, expect, it } from 'vitest'
import { normalizeFilters, pickUsgsFeedUrl, WEEK_MIN_MAG_FLOOR } from './useEarthquakes'

describe('pickUsgsFeedUrl', () => {
  it('uses all_hour for hour range', () => {
    expect(pickUsgsFeedUrl('hour', 0)).toContain('all_hour')
  })

  it('prefers 2.5_day when minMag ≥ 2.5', () => {
    expect(pickUsgsFeedUrl('day', 2.5)).toContain('2.5_day')
  })

  it('never uses all_week', () => {
    expect(pickUsgsFeedUrl('week', 0)).toContain('2.5_week')
    expect(pickUsgsFeedUrl('week', 0)).not.toContain('all_week')
  })

  it('uses 4.5_week for high filters', () => {
    expect(pickUsgsFeedUrl('week', 4.5)).toContain('4.5_week')
  })
})

describe('normalizeFilters', () => {
  it('floors week minMag at 2.5', () => {
    const f = normalizeFilters({ timeRange: 'week', minMag: 0 })
    expect(f.minMag).toBe(WEEK_MIN_MAG_FLOOR)
  })

  it('leaves day alone', () => {
    const f = normalizeFilters({ timeRange: 'day', minMag: 0 })
    expect(f.minMag).toBe(0)
  })
})
