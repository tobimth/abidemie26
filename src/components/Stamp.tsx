import type { ReactNode } from 'react'
import './Stamp.css'

export function Stamp({ children }: { children: ReactNode }) {
  return (
    <div className="stamp">
      {children}
    </div>
  )
}
