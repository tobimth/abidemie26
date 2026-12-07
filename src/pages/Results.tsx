import { useNavigate } from 'react-router-dom'
import { Button } from '../components/Button'

export function Results() {
  const navigate = useNavigate()

  return (
    <div className="page" style={{ textAlign: 'center', justifyContent: 'center', gap: 'calc(var(--space) * 3)' }}>
      <h1>Ergebnisse</h1>
      <p style={{ fontSize: '1.5rem' }}>Kommt am Abend</p>
      <Button variant="secondary" onClick={() => navigate('/')}>Zurück</Button>
    </div>
  )
}
