import { useState, useEffect, useCallback } from 'react'
import { claimParticipant, setMyStatus, getConversationPrompts } from '../lib/api'
import { supabase } from '../lib/supabase'
import { useEventState, useCurrentRound, useParticipants, usePairings } from '../lib/realtime'
import { syncServerTime } from '../lib/time'
import { EDITION } from '../config'
import type { Participant, ConversationPrompt } from '../types'
import { Button } from '../components/Button'
import { Stamp } from '../components/Stamp'
import { Countdown } from '../components/Countdown'
import './SpeedDating.css'

export function SpeedDating() {
  const [myParticipant, setMyParticipant] = useState<Participant | null>(null)
  const [nameInput, setNameInput] = useState('')
  const [error, setError] = useState('')
  const [joining, setJoining] = useState(false)
  const [prompts, setPrompts] = useState<ConversationPrompt[]>([])

  const { data: eventState } = useEventState()
  const { data: currentRound } = useCurrentRound()
  const { data: participants } = useParticipants()
  const { data: pairings } = usePairings(currentRound?.id ?? null)

  useEffect(() => {
    syncServerTime()
    getConversationPrompts().then(setPrompts).catch(() => {})
  }, [])

  // Check if already registered
  useEffect(() => {
    async function check() {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session?.user) return
      const { data } = await supabase
        .from('participants')
        .select('*')
        .eq('edition', EDITION)
        .eq('user_id', session.user.id)
        .maybeSingle()
      if (data) setMyParticipant(data)
    }
    check()
  }, [])

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (nameInput.trim().length < 3) {
      setError('Bitte gib deinen vollen Namen ein (mind. 3 Zeichen)')
      return
    }
    setError('')
    setJoining(true)
    try {
      const p = await claimParticipant(nameInput.trim())
      setMyParticipant(p)
    } catch {
      setError('Fehler beim Anmelden – versuch\u2019s nochmal')
    } finally {
      setJoining(false)
    }
  }

  const togglePause = async () => {
    if (!myParticipant) return
    const newStatus = myParticipant.status === 'active' ? 'paused' : 'active'
    try {
      await setMyStatus(newStatus)
      setMyParticipant({ ...myParticipant, status: newStatus })
    } catch { /* ignore */ }
  }

  const vibrate = useCallback(() => {
    if (navigator.vibrate) navigator.vibrate([200, 100, 200])
  }, [])

  // Vibrate on new round
  const myPairing = myParticipant
    ? pairings.find((p) => p.participant_ids.includes(myParticipant.id))
    : null

  useEffect(() => {
    if (currentRound && myPairing) vibrate()
  }, [currentRound?.id, myPairing, vibrate])

  // If speeddating is closed
  if (eventState && !eventState.speeddating_open) {
    return (
      <div className="page" style={{ textAlign: 'center', justifyContent: 'center' }}>
        <Stamp>Speed-Dating beendet</Stamp>
        <p style={{ marginTop: 'calc(var(--space) * 3)' }}>Danke fürs Mitmachen!</p>
      </div>
    )
  }

  // Name entry
  if (!myParticipant) {
    return (
      <div className="page speed-dating">
        <h1>Speed-Dating</h1>
        <p style={{ color: 'var(--color-text-muted)', textAlign: 'center', marginBottom: 'calc(var(--space) * 3)' }}>
          Gib deinen vollen Namen ein, damit die anderen dich finden können.
        </p>
        <form onSubmit={handleJoin} style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 'calc(var(--space) * 2)' }}>
          <input
            type="text"
            placeholder="Vor- und Nachname"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            autoFocus
            autoComplete="name"
          />
          {error && <p style={{ color: 'var(--color-red)', fontSize: '.9rem' }}>{error}</p>}
          <Button type="submit" fullWidth disabled={joining}>
            {joining ? 'Moment...' : 'Speed-Dating für mich starten'}
          </Button>
        </form>
      </div>
    )
  }

  const activeCount = participants.filter((p) => p.status === 'active').length

  // Get partner names
  const partnerNames = myPairing
    ? myPairing.participant_ids
        .filter((id) => id !== myParticipant.id)
        .map((id) => participants.find((p) => p.id === id)?.full_name ?? '???')
    : []

  // Get prompt text
  const promptText = myPairing?.prompt_id
    ? prompts.find((p) => p.id === myPairing.prompt_id)?.text ?? ''
    : ''

  return (
    <div className="page speed-dating">
      <div className="sd-header">
        <span className="sd-name">{myParticipant.full_name}</span>
        <span className="sd-active">{activeCount} aktiv</span>
      </div>

      {myPairing && currentRound ? (
        <div className="sd-match">
          <Stamp>Runde {currentRound.number}</Stamp>
          <div className="sd-match-card">
            <div className="sd-match-card__dots">
              <span /><span /><span /><span /><span />
            </div>
            <span className="sd-match-card__label">Such:</span>
            <h2 className="sd-match-card__name">{partnerNames.join(' & ')}</h2>
            {promptText && <p className="sd-match-card__prompt">{promptText}</p>}
          </div>
          <Countdown endsAt={currentRound.ends_at} />
        </div>
      ) : (
        <div className="sd-waiting">
          <p className="sd-waiting__text">
            {myParticipant.status === 'paused'
              ? 'Du bist pausiert. Klick unten, um wieder dabei zu sein.'
              : 'Warte auf die nächste Runde...'}
          </p>
          {!myPairing && currentRound && (
            <p style={{ color: 'var(--color-text-muted)', fontSize: '.9rem' }}>
              Du bist ab der nächsten Runde dabei
            </p>
          )}
        </div>
      )}

      <Button
        variant="secondary"
        onClick={togglePause}
        style={{ marginTop: 'auto' }}
      >
        {myParticipant.status === 'active' ? 'Pause / bin weg' : 'Wieder dabei'}
      </Button>
    </div>
  )
}
