import { useEffect, useState, type ReactNode } from 'react'
import { ensureAnonymousSession } from '../lib/auth'
import { checkMembership } from '../lib/auth'
import { PasswordGate } from '../pages/PasswordGate'

export function RequireMember({ children }: { children: ReactNode }) {
  const [state, setState] = useState<'loading' | 'member' | 'gate'>('loading')

  useEffect(() => {
    async function init() {
      await ensureAnonymousSession()
      const member = await checkMembership()
      setState(member ? 'member' : 'gate')
    }
    init().catch((err) => {
      console.error('Auth init failed:', err)
      setState('gate')
    })
  }, [])

  if (state === 'loading') return <div className="page"><p>Laden...</p></div>
  if (state === 'gate') return <PasswordGate onSuccess={() => setState('member')} />
  return <>{children}</>
}
