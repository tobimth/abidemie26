import { useState, useEffect, useCallback } from 'react'
import {
  adminSetReveal, adminStartRound, adminSetSpeeddating,
  adminSetParticipantStatus, getConversationPrompts, getAllPairings, getStats
} from '../lib/api'
import { useEventState, useCurrentRound, useParticipants } from '../lib/realtime'
import { computeMatching, type MatchGroup } from '../lib/matching'
import { getRemainingSeconds } from '../lib/time'
import { syncServerTime } from '../lib/time'
import type { ConversationPrompt, Stats, StatItem, ScaleConfig } from '../types'
import { Button } from '../components/Button'
import { Countdown } from '../components/Countdown'
import { StatBar } from '../components/StatBar'
import './Admin.css'

function StatSlide({ item }: { item: StatItem }) {
  if (item.type === 'single' || item.type === 'multi') {
    return (
      <div className="admin-stat-slide">
        <h3>{item.question_text}</h3>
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
      <div className="admin-stat-slide">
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
            count={count}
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
      <div className="admin-stat-slide">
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

export function Admin() {
  const { data: eventState, refresh: refreshState } = useEventState()
  const { data: currentRound } = useCurrentRound()
  const { data: participants } = useParticipants()
  const [prompts, setPrompts] = useState<ConversationPrompt[]>([])
  const [preview, setPreview] = useState<MatchGroup[] | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [stats, setStats] = useState<Stats | null>(null)
  const [slideIdx, setSlideIdx] = useState(0)

  useEffect(() => {
    syncServerTime()
    getConversationPrompts().then(setPrompts).catch(() => {})
    getStats().then(setStats).catch(() => {})
  }, [])

  const refreshStats = () => getStats().then(setStats).catch(() => {})

  const activeParticipants = participants.filter((p) => p.status === 'active')

  const handleRevealToggle = async () => {
    if (!eventState) return
    setBusy(true)
    try {
      await adminSetReveal(!eventState.stats_revealed)
      refreshState()
    } catch (e) {
      setError(String(e))
    } finally {
      setBusy(false)
    }
  }

  const generateMatching = useCallback(async () => {
    setError('')
    try {
      const allPairings = await getAllPairings()
      const activeIds = activeParticipants.map((p) => p.id)
      const groups = computeMatching(activeIds, allPairings, prompts)
      setPreview(groups)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [activeParticipants, prompts])

  const startRound = async () => {
    if (!preview) return
    setBusy(true)
    setError('')
    try {
      await adminStartRound(preview)
      setPreview(null)
    } catch (e) {
      setError(String(e))
    } finally {
      setBusy(false)
    }
  }

  const toggleSpeeddating = async () => {
    const isOpen = eventState?.speeddating_open
    if (isOpen && !confirm('Speed-Dating wirklich beenden?')) return
    setBusy(true)
    try {
      await adminSetSpeeddating(!isOpen)
      refreshState()
    } catch (e) {
      setError(String(e))
    } finally {
      setBusy(false)
    }
  }

  const toggleParticipant = async (id: string, currentStatus: string) => {
    const newStatus = currentStatus === 'active' ? 'paused' : 'active'
    try {
      await adminSetParticipantStatus(id, newStatus as 'active' | 'paused')
    } catch { /* ignore */ }
  }

  const roundActive = currentRound && getRemainingSeconds(currentRound.ends_at) > 0
  const questions = stats?.questions ?? []
  const currentQuestion = questions[slideIdx]

  return (
    <div className="page admin">
      <h1>Admin</h1>

      {error && <p className="admin__error">{error}</p>}

      <section className="admin__section">
        <h2>Ergebnisse</h2>
        <div className="admin__row">
          <span>Statistiken sichtbar:</span>
          <Button
            variant={eventState?.stats_revealed ? 'primary' : 'secondary'}
            onClick={handleRevealToggle}
            disabled={busy}
          >
            {eventState?.stats_revealed ? 'Verbergen' : 'Revealen'}
          </Button>
        </div>
        <Button variant="secondary" onClick={refreshStats} style={{ fontSize: '.85rem', minHeight: '36px' }}>
          Ergebnisse aktualisieren
        </Button>
        {questions.length > 0 && (
          <div className="admin-stats-viewer">
            {currentQuestion && <StatSlide item={currentQuestion} />}
            <div className="admin-stats-nav">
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
          </div>
        )}
        {questions.length === 0 && stats && (
          <p style={{ color: 'var(--color-text-muted)', fontSize: '.9rem' }}>Noch keine Antworten</p>
        )}
      </section>

      <section className="admin__section">
        <h2>Speed-Dating</h2>
        <p className="admin__info">{activeParticipants.length} aktiv / {participants.length} gesamt</p>

        {currentRound && (
          <div className="admin__round">
            <strong>Runde {currentRound.number}</strong>
            {roundActive ? (
              <Countdown endsAt={currentRound.ends_at} />
            ) : (
              <span style={{ color: 'var(--color-text-muted)' }}>Beendet</span>
            )}
          </div>
        )}

        <div className="admin__actions">
          <Button onClick={generateMatching} disabled={activeParticipants.length < 2}>
            {preview ? 'Neu würfeln' : 'Nächste Runde vorbereiten'}
          </Button>

          {preview && (
            <div className="admin__preview">
              <h3>Vorschau ({preview.length} Gruppen)</h3>
              {preview.map((g, i) => (
                <div key={i} className="admin__group">
                  {g.participant_ids.map((id) => {
                    const p = participants.find((x) => x.id === id)
                    return <span key={id}>{p?.full_name ?? id}</span>
                  })}
                  <span className="admin__prompt">
                    Frage: {prompts.find((p) => p.id === g.prompt_id)?.text?.slice(0, 40) ?? '?'}...
                  </span>
                </div>
              ))}
              <Button onClick={startRound} disabled={busy}>
                {roundActive ? 'Trotzdem starten' : 'Runde starten'}
              </Button>
            </div>
          )}

          <Button
            variant="secondary"
            onClick={toggleSpeeddating}
          >
            {eventState?.speeddating_open ? 'Speed-Dating beenden' : 'Speed-Dating öffnen'}
          </Button>
        </div>

        <div className="admin__participants">
          <h3>Teilnehmende</h3>
          {participants.map((p) => (
            <div key={p.id} className="admin__participant">
              <span>{p.full_name}</span>
              <Button
                variant="secondary"
                onClick={() => toggleParticipant(p.id, p.status)}
                style={{ fontSize: '.8rem', minHeight: '32px', padding: '4px 12px' }}
              >
                {p.status === 'active' ? 'Pausieren' : 'Aktivieren'}
              </Button>
            </div>
          ))}
        </div>
      </section>

      <a href="#/beamer" target="_blank" className="admin__beamer-link">
        Beamer-Ansicht öffnen
      </a>
    </div>
  )
}
