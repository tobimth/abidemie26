import { useState } from 'react'
import { becomeAdmin } from '../lib/auth'
import { Button } from '../components/Button'

export function AdminLogin({ onSuccess }: { onSuccess: () => void }) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!password.trim()) return
    setError('')
    setLoading(true)
    try {
      const ok = await becomeAdmin(password.trim())
      if (ok) {
        onSuccess()
      } else {
        setError('Falsches Admin-Passwort')
      }
    } catch {
      setError('Fehler – versuch\u2019s nochmal')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="page password-gate">
      <h1>Admin</h1>
      <form onSubmit={handleSubmit} className="password-gate__form">
        <input
          type="password"
          placeholder="Admin-Passwort"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoFocus
          autoComplete="off"
        />
        {error && <p className="password-gate__error">{error}</p>}
        <Button type="submit" fullWidth disabled={loading || !password.trim()}>
          {loading ? 'Moment...' : 'Einloggen'}
        </Button>
      </form>
    </div>
  )
}
