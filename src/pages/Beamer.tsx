import { useEffect, useState, useCallback } from 'react'
import { getStats } from '../lib/api'
import { useEventState, useCurrentRound, useParticipants } from '../lib/realtime'
import { syncServerTime } from '../lib/time'
import type { Stats, StatItem } from '../types'
import { Logo } from '../components/Logo'
import { Stamp } from '../components/Stamp'
import { Countdown } from '../components/Countdown'
import { StatBar } from '../components/StatBar'
import './Beamer.css'

type Mode = 'stats' | 'speeddating'

export function Beamer() {
  const [mode, setMode] = useState<Mode>('stats')
  const [stats, setStats] = useState<Stats | null>(null)
  const [slideIdx, setSlideIdx] = useState(0)
  const { data: eventState } = useEventState()
  const { data: currentRound } = useCurrentRound()
  const { data: participants } = useParticipants()

  useEffect(() => {
    syncServerTime()
    getStats().then(setStats).catch(() => {})
  }, [eventState?.stats_revealed])

  const handleKey = useCallback((e: KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === ' ') {
      setSlideIdx((i) => i + 1)
    } else if (e.key === 'ArrowLeft') {
      setSlideIdx((i) => Math.max(0, i - 1))
    } else if (e.key === 'm' || e.key === 'M') {
      setMode((m) => m === 'stats' ? 'speeddating' : 'stats')
    }
  }, [])

  useEffect(() => {
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [handleKey])

  const activeCount = participants.filter((p) => p.status === 'active').length

  if (mode === 'speeddating') {
    return (
      <div className="beamer">
        <Logo size="small" />
        {currentRound ? (
          <>
            <Stamp>Runde {currentRound.number}</Stamp>
            <Countdown endsAt={currentRound.ends_at} />
            <p className="beamer__info">{activeCount} Teilnehmende</p>
          </>
        ) : (
          <p className="beamer__info">Warte auf nächste Runde...</p>
        )}
        <p className="beamer__hint">M = Modus wechseln</p>
      </div>
    )
  }

  // Stats mode
  const questions = stats?.questions ?? []
  const currentQuestion = questions[slideIdx % Math.max(questions.length, 1)] as StatItem | undefined

  if (!stats?.revealed) {
    return (
      <div className="beamer">
        <Logo size="large" />
        <h1>5-Jahres-Treffen</h1>
        <p className="beamer__hint">Ergebnisse kommen gleich... | M = Modus wechseln</p>
      </div>
    )
  }

  return (
    <div className="beamer">
      <div className="beamer__slide">
        {currentQuestion && (
          <>
            <h2 className="beamer__question">{currentQuestion.question_text}</h2>
            {(currentQuestion.type === 'single' || currentQuestion.type === 'multi') && currentQuestion.options && (
              <div className="beamer__bars">
                {currentQuestion.options.map((opt) => (
                  <StatBar
                    key={opt.id}
                    label={opt.label}
                    percentage={currentQuestion.percentages?.[opt.id] ?? 0}
                    count={currentQuestion.counts?.[opt.id] ?? 0}
                  />
                ))}
              </div>
            )}
            {currentQuestion.type === 'scale' && (
              <div className="beamer__bars">
                {currentQuestion.distribution && Object.entries(currentQuestion.distribution).map(([val, count]) => (
                  <StatBar
                    key={val}
                    label={val}
                    percentage={(count / Object.values(currentQuestion.distribution!).reduce((a, b) => a + b, 0)) * 100}
                    count={count}
                  />
                ))}
                {currentQuestion.mean !== undefined && (
                  <p className="beamer__mean">Durchschnitt: {currentQuestion.mean.toFixed(1)}</p>
                )}
              </div>
            )}
            {currentQuestion.type === 'estimate' && (
              <div className="beamer__estimate">
                <div>
                  <span className="beamer__est-label">Geschätzt</span>
                  <span className="beamer__est-value" style={{ textDecoration: 'line-through', opacity: 0.5 }}>
                    {currentQuestion.estimated_mean !== undefined ? Math.round(currentQuestion.estimated_mean) : '?'} %
                  </span>
                </div>
                <div>
                  <span className="beamer__est-label">Tatsächlich</span>
                  <span className="beamer__est-value beamer__est-value--actual">
                    {currentQuestion.actual_value !== undefined ? Math.round(currentQuestion.actual_value) : '?'} %
                  </span>
                </div>
              </div>
            )}
          </>
        )}
      </div>
      <div className="beamer__footer">
        <span>{slideIdx + 1} / {questions.length}</span>
        <span className="beamer__hint">Pfeiltasten = navigieren | M = Modus wechseln</span>
      </div>
    </div>
  )
}
