import { useState } from 'react'
import { joinEvent } from '../lib/auth'
import { Logo } from '../components/Logo'
import { Button } from '../components/Button'
import './PasswordGate.css'

export function PasswordGate({ onSuccess }: { onSuccess: () => void }) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!password.trim()) return
    setError('')
    setLoading(true)
    try {
      const ok = await joinEvent(password.trim())
      if (ok) {
        onSuccess()
      } else {
        setError('Falsches Passwort')
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      setError('Fehler: ' + msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="page password-gate">
      <div className="password-gate__logo">
        <Logo size="large" />
      </div>
      <h1>5-Jahres-Treffen</h1>
      <p className="password-gate__subtitle">Gib das Passwort ein, das in der WhatsApp-Gruppe steht.</p>
      <form onSubmit={handleSubmit} className="password-gate__form">
        <input
          type="password"
          placeholder="Passwort"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoFocus
          autoComplete="off"
        />
        {error && <p className="password-gate__error">{error}</p>}
        <Button type="submit" fullWidth disabled={loading || !password.trim()}>
          {loading ? 'Moment...' : 'Rein!'}
        </Button>
      </form>
    </div>
  )
}
