import { useState, useEffect } from 'react'
import { getRemainingSeconds, formatCountdown } from '../lib/time'
import './Countdown.css'

export function Countdown({ endsAt, onFinished }: { endsAt: string; onFinished?: () => void }) {
  const [remaining, setRemaining] = useState(() => getRemainingSeconds(endsAt))

  useEffect(() => {
    const interval = setInterval(() => {
      const r = getRemainingSeconds(endsAt)
      setRemaining(r)
      if (r <= 0) {
        clearInterval(interval)
        onFinished?.()
      }
    }, 1000)
    return () => clearInterval(interval)
  }, [endsAt, onFinished])

  const isUrgent = remaining > 0 && remaining <= 60

  return (
    <div className={`countdown ${isUrgent ? 'countdown--urgent' : ''}`}>
      {remaining > 0 ? formatCountdown(remaining) : 'Zeit um!'}
    </div>
  )
}
