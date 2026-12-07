import { useEffect, useState } from 'react'
import { getStats, getResponseCount } from '../lib/api'
import type { Stats, StatItem, ScaleConfig } from '../types'
import { StatBar } from '../components/StatBar'
import './Results.css'

function QuestionResult({ item }: { item: StatItem }) {
  if (item.type === 'single' || item.type === 'multi') {
    return (
      <div className="result-item">
        <h3 className="result-item__title">{item.question_text}</h3>
        {item.options?.map((opt) => (
          <StatBar
            key={opt.id}
            label={opt.label}
            percentage={item.percentages?.[opt.id] ?? 0}
            count={item.counts?.[opt.id] ?? 0}
          />
        ))}
      </div>
    )
  }

  if (item.type === 'scale') {
    const config = item.config as ScaleConfig | null
    return (
      <div className="result-item">
        <h3 className="result-item__title">{item.question_text}</h3>
        {config && (
          <div className="result-item__scale-labels">
            <span>{config.minLabel}</span>
            <span>{config.maxLabel}</span>
          </div>
        )}
        {item.distribution && Object.entries(item.distribution).map(([val, count]) => (
          <StatBar
            key={val}
            label={val}
            percentage={item.mean ? (count / Object.values(item.distribution!).reduce((a, b) => a + b, 0)) * 100 : 0}
            count={count}
          />
        ))}
        {item.mean !== undefined && (
          <p className="result-item__mean">Durchschnitt: {item.mean.toFixed(1)}</p>
        )}
      </div>
    )
  }

  if (item.type === 'estimate') {
    return (
      <div className="result-item result-item--estimate">
        <h3 className="result-item__title">{item.question_text}</h3>
        <div className="estimate-comparison">
          <div className="estimate-box">
            <span className="estimate-label">Geschätzt</span>
            <span className="estimate-number">
              <span style={{ textDecoration: 'line-through', opacity: 0.5 }}>
                {item.estimated_mean !== undefined ? Math.round(item.estimated_mean) : '?'} %
              </span>
            </span>
          </div>
          <div className="estimate-box estimate-box--actual">
            <span className="estimate-label">Tatsächlich</span>
            <span className="estimate-number">
              {item.actual_value !== undefined ? Math.round(item.actual_value) : '?'} %
            </span>
          </div>
        </div>
      </div>
    )
  }

  return null
}

export function Results() {
  const [stats, setStats] = useState<Stats | null>(null)
  const [count, setCount] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([getStats(), getResponseCount()])
      .then(([s, c]) => { setStats(s); setCount(c) })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <div className="page"><p>Laden...</p></div>
  if (!stats) return <div className="page"><p>Fehler beim Laden</p></div>

  if (!stats.revealed) {
    return (
      <div className="page" style={{ textAlign: 'center', justifyContent: 'center' }}>
        <h1>Ergebnisse</h1>
        <p style={{ fontSize: '2rem' }}>Kommt am Abend</p>
        {count !== null && (
          <p style={{ color: 'var(--color-text-muted)' }}>{count} Antworten bisher</p>
        )}
      </div>
    )
  }

  return (
    <div className="page results">
      <h1>
        <span style={{ textDecoration: 'line-through', opacity: 0.4 }}>2021</span>{' '}
        2026
      </h1>
      {stats.total_responses !== undefined && (
        <p className="results__total">{stats.total_responses} Antworten</p>
      )}
      <div className="results__list">
        {stats.questions?.map((item) => (
          <QuestionResult key={item.question_id} item={item} />
        ))}
      </div>
    </div>
  )
}
