import { useEffect, useState, type ReactNode } from 'react'
import { checkAdmin } from '../lib/auth'
import { AdminLogin } from '../pages/AdminLogin'

export function RequireAdmin({ children }: { children: ReactNode }) {
  const [state, setState] = useState<'loading' | 'admin' | 'gate'>('loading')

  useEffect(() => {
    checkAdmin().then((ok) => setState(ok ? 'admin' : 'gate')).catch(() => setState('gate'))
  }, [])

  if (state === 'loading') return <div className="page"><p>Laden...</p></div>
  if (state === 'gate') return <AdminLogin onSuccess={() => setState('admin')} />
  return <>{children}</>
}
