import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Logo } from '../components/Logo'
import { Card } from '../components/Card'
import { getResponseCount } from '../lib/api'
import { useEventState } from '../lib/realtime'
import './Home.css'

export function Home() {
  const navigate = useNavigate()
  const [responseCount, setResponseCount] = useState<number | null>(null)
  const { data: eventState } = useEventState()

  useEffect(() => {
    getResponseCount().then(setResponseCount).catch(() => {})
  }, [])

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
          {responseCount !== null && (
            <span className="home__count">{responseCount} haben schon mitgemacht</span>
          )}
        </Card>

        {eventState?.speeddating_open && (
          <Card onClick={() => navigate('/speeddating')}>
            <h2>Speed-Dating</h2>
            <p>Lerne die Leute (nochmal) kennen</p>
          </Card>
        )}
      </div>

      <button className="home__link" onClick={() => navigate('/ergebnisse')}>
        Ergebnisse ansehen
      </button>
    </div>
  )
}
