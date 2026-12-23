import { useNavigate } from 'react-router-dom'
import { Logo } from '../components/Logo'
import { Card } from '../components/Card'
import { useEventState } from '../lib/realtime'
import './Home.css'

export function Home() {
  const navigate = useNavigate()
  const { data: eventState } = useEventState()

  return (
    <div className="page home">
      <div className="home__logo">
        <Logo size="large" />
      </div>
      <h1>5-Jahres-Treffen</h1>

      <div className="home__cards">
        <Card onClick={() => navigate('/umfrage')}>
          <h2>Umfrage</h2>
          <p>Anonyme Fragen zu den letzten 5 Jahren</p>
        </Card>

        <Card onClick={() => navigate('/ergebnisse')}>
          <h2>Ergebnisse</h2>
          <p>Ergebnisse der Umfrage anschauen</p>
        </Card>

        {eventState?.speeddating_open && (
          <Card onClick={() => navigate('/speeddating')}>
            <h2>Speed-Dating</h2>
            <p>Lerne die Leute (nochmal) kennen</p>
          </Card>
        )}
      </div>
    </div>
  )
}
