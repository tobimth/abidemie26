import { useEffect, useState } from 'react'
import './StatBar.css'

export function StatBar({ label, percentage, count }: { label: string; percentage: number; count?: number }) {
  const [width, setWidth] = useState(0)

  useEffect(() => {
    requestAnimationFrame(() => setWidth(percentage))
  }, [percentage])

  return (
    <div className="stat-bar">
      <div className="stat-bar__label">{label}</div>
      <div className="stat-bar__track">
        <div className="stat-bar__fill" style={{ width: `${width}%` }} />
        <span className="stat-bar__value">{Math.round(percentage)}%</span>
      </div>
      {count !== undefined && <span className="stat-bar__count">{count}</span>}
    </div>
  )
}
