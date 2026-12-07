import { useState } from 'react'

export function Logo({ size = 'large' }: { size?: 'large' | 'small' }) {
  const [failed, setFailed] = useState(false)
  const src = `${import.meta.env.BASE_URL}logo/logo-abidemie-26.png`

  const style = size === 'large'
    ? { maxWidth: '320px', width: '100%', height: 'auto' }
    : { height: '36px', width: 'auto' }

  if (failed) {
    return (
      <div style={{
        fontFamily: 'var(--font-display)',
        fontSize: size === 'large' ? '2.5rem' : '1.2rem',
        color: 'var(--color-text)',
        textAlign: 'center' as const,
        letterSpacing: '.04em',
      }}>
        ABIDEMIE <span style={{ textDecoration: 'line-through' }}>21</span> 26
      </div>
    )
  }

  return (
    <img
      src={src}
      alt="ABIDEMIE 26"
      style={style}
      onError={() => setFailed(true)}
    />
  )
}
