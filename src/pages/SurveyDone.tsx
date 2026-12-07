import { useNavigate } from 'react-router-dom'
import { Stamp } from '../components/Stamp'
import { Button } from '../components/Button'

export function SurveyDone() {
  const navigate = useNavigate()

  return (
    <div className="page" style={{ textAlign: 'center', justifyContent: 'center', gap: 'calc(var(--space) * 3)' }}>
      <Stamp>Umfrage abgeschickt</Stamp>
      <p>Danke! Die Ergebnisse gibt's am Abend des Treffens.</p>
      <Button variant="secondary" onClick={() => navigate('/')}>Zurück zur Startseite</Button>
    </div>
  )
}
