import { describe, expect, it } from 'vitest'
import { isNearDuplicate, parseEmscMessage } from './emsc'
import type { Earthquake } from './types'

function quake(partial: Partial<Earthquake> & Pick<Earthquake, 'id'>): Earthquake {
  return {
    time: Date.parse('2025-03-05T09:45:07.0Z'),
    lat: 40.115,
    lon: 28.5381,
    depthKm: 7,
    mag: 1.4,
    place: 'WESTERN TURKEY',
    url: '',
    source: 'emsc',
    ...partial,
  }
}

const samplePayload = {
  action: 'create',
  data: {
    type: 'Feature',
    geometry: {
      type: 'Point',
      coordinates: [28.5381, 40.115, -7.0],
    },
    id: '20250305_0000090',
    properties: {
      source_id: '1779128',
      source_catalog: 'EMSC-RTS',
      lastupdate: '2025-03-05T10:06:56.102425Z',
      time: '2025-03-05T09:45:07.0Z',
      flynn_region: 'WESTERN TURKEY',
      lat: 40.115,
      lon: 28.5381,
      depth: 7.0,
      evtype: 'ke',
      auth: 'AFAD',
      mag: 1.4,
      magtype: 'ml',
      unid: '20250305_0000090',
    },
  },
}

describe('parseEmscMessage', () => {
  it('parses a create message into a normalized Earthquake', () => {
    const q = parseEmscMessage(JSON.stringify(samplePayload))
    expect(q).not.toBeNull()
    expect(q!.id).toBe('emsc:20250305_0000090')
    expect(q!.source).toBe('emsc')
    expect(q!.mag).toBe(1.4)
    expect(q!.lat).toBe(40.115)
    expect(q!.lon).toBe(28.5381)
    expect(q!.depthKm).toBe(7)
    expect(q!.time).toBe(Date.parse('2025-03-05T09:45:07.0Z'))
    expect(q!.place).toBe('WESTERN TURKEY (AFAD)')
    expect(q!.url).toContain('unid=20250305_0000090')
  })

  it('accepts update actions', () => {
    const q = parseEmscMessage(
      JSON.stringify({ ...samplePayload, action: 'update' }),
    )
    expect(q).not.toBeNull()
    expect(q!.id).toBe('emsc:20250305_0000090')
  })

  it('uses absolute depth from properties (geometry may be negative)', () => {
    const q = parseEmscMessage(JSON.stringify(samplePayload))
    expect(q!.depthKm).toBe(7)
  })

  it('falls back to geometry coordinates when lat/lon props missing', () => {
    const payload = structuredClone(samplePayload)
    delete (payload.data.properties as { lat?: number }).lat
    delete (payload.data.properties as { lon?: number }).lon
    const q = parseEmscMessage(JSON.stringify(payload))
    expect(q!.lat).toBe(40.115)
    expect(q!.lon).toBe(28.5381)
  })

  it('returns null for invalid JSON', () => {
    expect(parseEmscMessage('not-json')).toBeNull()
  })

  it('returns null for unknown actions', () => {
    expect(
      parseEmscMessage(JSON.stringify({ ...samplePayload, action: 'delete' })),
    ).toBeNull()
  })

  it('returns null when mag is missing', () => {
    const payload = structuredClone(samplePayload)
    payload.data.properties.mag = null as unknown as number
    expect(parseEmscMessage(JSON.stringify(payload))).toBeNull()
  })

  it('returns null when time is unparseable', () => {
    const payload = structuredClone(samplePayload)
    payload.data.properties.time = 'not-a-date'
    expect(parseEmscMessage(JSON.stringify(payload))).toBeNull()
  })
})

describe('isNearDuplicate', () => {
  const base = quake({ id: 'a' })

  it('matches nearby same-time events', () => {
    const other = quake({
      id: 'b',
      lat: base.lat + 0.1,
      lon: base.lon + 0.1,
      mag: base.mag + 0.3,
      source: 'usgs',
    })
    expect(isNearDuplicate(base, other)).toBe(true)
  })

  it('rejects events farther than ~0.5°', () => {
    const other = quake({ id: 'b', lat: base.lat + 0.6, lon: base.lon })
    expect(isNearDuplicate(base, other)).toBe(false)
  })

  it('rejects events more than 3 minutes apart', () => {
    const other = quake({ id: 'b', time: base.time + 181_000 })
    expect(isNearDuplicate(base, other)).toBe(false)
  })

  it('rejects magnitude difference > 1.0', () => {
    const other = quake({ id: 'b', mag: base.mag + 1.1 })
    expect(isNearDuplicate(base, other)).toBe(false)
  })

  it('is symmetric', () => {
    const other = quake({ id: 'b', lat: base.lat + 0.05, mag: base.mag + 0.2 })
    expect(isNearDuplicate(base, other)).toBe(isNearDuplicate(other, base))
  })
})
