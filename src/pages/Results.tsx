import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { getStats } from '../lib/api'
import { useEventState } from '../lib/realtime'
import { Button } from '../components/Button'
import { StatBar } from '../components/StatBar'
import type { Stats, StatItem, ScaleConfig } from '../types'
import './Results.css'

function StatSlide({ item }: { item: StatItem }) {
  if (item.type === 'single' || item.type === 'multi') {
    return (
      <div className="result-slide">
        <h3>{item.question_text}</h3>
        {item.options?.map((opt) => (
          <StatBar
            key={opt.id}
            label={opt.label}
            percentage={item.percentages?.[opt.id] ?? 0}
          />
        ))}
      </div>
    )
  }
  if (item.type === 'scale') {
    const config = item.config as ScaleConfig | null
    return (
      <div className="result-slide">
        <h3>{item.question_text}</h3>
        {config && (
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '.8rem', color: 'var(--color-text-muted)', marginBottom: '8px' }}>
            <span>{config.minLabel}</span>
            <span>{config.maxLabel}</span>
          </div>
        )}
        {item.distribution && Object.entries(item.distribution).map(([val, count]) => (
          <StatBar
            key={val}
            label={val}
            percentage={(count / Object.values(item.distribution!).reduce((a, b) => a + b, 0)) * 100}
          />
        ))}
        {item.mean !== undefined && (
          <p style={{ fontFamily: 'var(--font-display)', fontSize: '1.1rem', marginTop: '8px' }}>
            Durchschnitt: {item.mean.toFixed(1)}
          </p>
        )}
      </div>
    )
  }
  if (item.type === 'estimate') {
    return (
      <div className="result-slide">
        <h3>{item.question_text}</h3>
        <div style={{ display: 'flex', gap: '16px', marginTop: '12px' }}>
          <div style={{ flex: 1, background: 'var(--color-surface-2)', borderRadius: '8px', padding: '16px', textAlign: 'center' }}>
            <span style={{ fontSize: '.8rem', color: 'var(--color-text-muted)', display: 'block', marginBottom: '4px' }}>Geschätzt</span>
            <span style={{ fontFamily: 'var(--font-display)', fontSize: '1.8rem', textDecoration: 'line-through', opacity: 0.5 }}>
              {item.estimated_mean !== undefined ? Math.round(item.estimated_mean) : '?'} %
            </span>
          </div>
          <div style={{ flex: 1, background: 'var(--color-surface-2)', borderRadius: '8px', padding: '16px', textAlign: 'center', border: '2px solid var(--color-red)' }}>
            <span style={{ fontSize: '.8rem', color: 'var(--color-text-muted)', display: 'block', marginBottom: '4px' }}>Tatsächlich</span>
            <span style={{ fontFamily: 'var(--font-display)', fontSize: '1.8rem' }}>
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
  const navigate = useNavigate()
  const { data: eventState } = useEventState()
  const [stats, setStats] = useState<Stats | null>(null)
  const [slideIdx, setSlideIdx] = useState(0)
  const [error, setError] = useState('')

  useEffect(() => {
    getStats().then(setStats).catch((e) => setError(String(e)))
  }, [])

  if (!eventState?.stats_revealed) {
    return (
      <div className="page" style={{ textAlign: 'center', justifyContent: 'center', gap: 'calc(var(--space) * 3)' }}>
        <h1>Ergebnisse</h1>
        <p style={{ color: 'var(--color-text-muted)' }}>Die Ergebnisse wurden noch nicht freigeschaltet.</p>
        <Button variant="secondary" onClick={() => navigate('/')}>Zurück</Button>
      </div>
    )
  }

  const questions = stats?.questions ?? []
  const currentQuestion = questions[slideIdx]

  return (
    <div className="page results">
      <h1>Ergebnisse</h1>

      {error && <p style={{ color: 'var(--color-red)' }}>{error}</p>}

      {questions.length > 0 && currentQuestion && (
        <>
          <StatSlide item={currentQuestion} />
          <div className="results__nav">
            <Button
              variant="secondary"
              onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
              disabled={slideIdx === 0}
              style={{ fontSize: '.85rem', minHeight: '36px', padding: '4px 16px' }}
            >
              Zurück
            </Button>
            <span style={{ color: 'var(--color-text-muted)', fontSize: '.85rem' }}>
              {slideIdx + 1} / {questions.length}
            </span>
            <Button
              variant="secondary"
              onClick={() => setSlideIdx((i) => Math.min(questions.length - 1, i + 1))}
              disabled={slideIdx === questions.length - 1}
              style={{ fontSize: '.85rem', minHeight: '36px', padding: '4px 16px' }}
            >
              Weiter
            </Button>
          </div>
        </>
      )}

      {questions.length === 0 && stats && (
        <p style={{ color: 'var(--color-text-muted)' }}>Noch keine Antworten</p>
      )}

      <Button variant="secondary" onClick={() => navigate('/')} style={{ marginTop: 'auto' }}>Zurück</Button>
    </div>
  )
}
