import type { ReactNode } from 'react'
import './Card.css'

export function Card({ children, onClick, className = '' }: { children: ReactNode; onClick?: () => void; className?: string }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag className={`card ${className}`} onClick={onClick}>
      {children}
    </Tag>
  )
}
