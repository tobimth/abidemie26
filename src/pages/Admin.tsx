import { useState, useEffect, useCallback } from 'react'
import {
  adminSetReveal, adminStartRound, adminSetSpeeddating,
  adminSetParticipantStatus, getConversationPrompts, getAllPairings
} from '../lib/api'
import { useEventState, useCurrentRound, useParticipants } from '../lib/realtime'
import { computeMatching, type MatchGroup } from '../lib/matching'
import { getRemainingSeconds } from '../lib/time'
import { syncServerTime } from '../lib/time'
import type { ConversationPrompt } from '../types'
import { Button } from '../components/Button'
import { Countdown } from '../components/Countdown'
import './Admin.css'

export function Admin() {
  const { data: eventState, refresh: refreshState } = useEventState()
  const { data: currentRound } = useCurrentRound()
  const { data: participants } = useParticipants()
  const [prompts, setPrompts] = useState<ConversationPrompt[]>([])
  const [preview, setPreview] = useState<MatchGroup[] | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    syncServerTime()
    getConversationPrompts().then(setPrompts).catch(() => {})
  }, [])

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

  return (
    <div className="page admin">
      <h1>Admin</h1>

      {error && <p className="admin__error">{error}</p>}

      <section className="admin__section">
        <h2>Umfrage</h2>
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
