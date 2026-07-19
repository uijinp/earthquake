type Props = {
  maxMag: number
  m5: number
  count: number
  isLoading: boolean
}

function levelFrom(maxMag: number, m5: number): {
  label: string
  className: string
  fill: number
} {
  if (maxMag >= 7 || m5 >= 5) return { label: 'CRITICAL', className: 'threat-critical', fill: 1 }
  if (maxMag >= 6 || m5 >= 2) return { label: 'HIGH', className: 'threat-high', fill: 0.78 }
  if (maxMag >= 5 || m5 >= 1) return { label: 'ELEVATED', className: 'threat-elevated', fill: 0.55 }
  if (maxMag >= 4) return { label: 'MODERATE', className: 'threat-moderate', fill: 0.35 }
  return { label: 'NOMINAL', className: 'threat-nominal', fill: 0.18 }
}

export function ThreatMeter({ maxMag, m5, count, isLoading }: Props) {
  const level = levelFrom(isLoading ? 0 : maxMag, isLoading ? 0 : m5)

  return (
    <div className={`threat-meter ${level.className}`} title="Derived from max magnitude & M5+ count">
      <div className="threat-meta">
        <span className="threat-kicker">THREAT INDEX</span>
        <span className={`threat-label mono`}>{isLoading ? 'SCAN…' : level.label}</span>
      </div>
      <div className="threat-bar" role="meter" aria-valuenow={Math.round(level.fill * 100)} aria-valuemin={0} aria-valuemax={100}>
        <div className="threat-fill" style={{ width: `${level.fill * 100}%` }} />
        <div className="threat-ticks" aria-hidden>
          <i /><i /><i /><i />
        </div>
      </div>
      <div className="threat-sub mono">
        {isLoading ? '—' : `${count} evt · max ${maxMag.toFixed(1)} · M5+ ${m5}`}
      </div>
    </div>
  )
}
