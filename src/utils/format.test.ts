import { describe, expect, it } from 'vitest'
import { wrapLonToView } from './format'

describe('wrapLonToView', () => {
  it('keeps lon near view center unchanged', () => {
    expect(wrapLonToView(135, 150)).toBeCloseTo(135)
  })

  it('wraps Americas next to Asia when view is Pacific', () => {
    // California ~ -120, Pacific center 150 → should become 240
    const wrapped = wrapLonToView(-120, 150)
    expect(wrapped).toBeCloseTo(240)
    expect(Math.abs(wrapped - 150)).toBeLessThanOrEqual(180)
  })

  it('wraps Japan near Americas when view is California', () => {
    const wrapped = wrapLonToView(140, -120)
    expect(Math.abs(wrapped - -120)).toBeLessThanOrEqual(180)
    expect(wrapped).toBeCloseTo(-220)
  })

  it('is stable across repeated wrapping', () => {
    const a = wrapLonToView(-170, 170)
    const b = wrapLonToView(a, 170)
    expect(a).toBeCloseTo(b)
  })
})
