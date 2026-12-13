import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getSurveyQuestions, submitSurvey } from '../lib/api'
import { EDITION, SURVEY_VERSION } from '../config'
import type { Question, Answers, ScaleConfig } from '../types'
import { Button } from '../components/Button'
import { ProgressBar } from '../components/ProgressBar'
import { SingleChoice } from '../components/survey/SingleChoice'
import { MultiChoice } from '../components/survey/MultiChoice'
import { ScaleQuestion } from '../components/survey/ScaleQuestion'
import { EstimateSlider } from '../components/survey/EstimateSlider'
import './Survey.css'

const STORAGE_KEY = `survey_draft_${EDITION}_v${SURVEY_VERSION}`
const SUBMITTED_KEY = `survey_submitted_${EDITION}_v${SURVEY_VERSION}`

export function Survey() {
  const navigate = useNavigate()
  const [questions, setQuestions] = useState<Question[]>([])
  const [answers, setAnswers] = useState<Answers>({})
  const [accepted, setAccepted] = useState(false)
  const [currentIdx, setCurrentIdx] = useState(0)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (localStorage.getItem(SUBMITTED_KEY)) {
      navigate('/umfrage/danke', { replace: true })
      return
    }
    getSurveyQuestions().then((q) => {
      setQuestions(q)
      const saved = localStorage.getItem(STORAGE_KEY)
      if (saved) {
        try { setAnswers(JSON.parse(saved)) } catch { /* ignore */ }
      }
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [navigate])

  useEffect(() => {
    if (Object.keys(answers).length > 0) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(answers))
    }
  }, [answers])

  if (loading) return <div className="page"><p>Laden...</p></div>
  if (questions.length === 0) return <div className="page"><p>Keine Fragen gefunden.</p></div>

  if (!accepted) {
    return (
      <div className="page survey">
        <h2 className="survey__question">Bevor es losgeht</h2>
        <div className="survey__privacy">
          <p>
            Alle Antworten werden <strong>vollständig anonym</strong> gespeichert – ohne Namen, ohne Geräte-ID, ohne Zuordnung zu einer Person.
          </p>
          <p>
            Die Daten werden ausschließlich für die Auswertung beim Abi-Treffen verwendet und nicht an Dritte weitergegeben.
          </p>
        </div>
        <Button onClick={() => setAccepted(true)} fullWidth>
          Verstanden, los geht's!
        </Button>
      </div>
    )
  }

  const q = questions[currentIdx]
  const isLast = currentIdx === questions.length - 1
  const answered = answers[q.id] !== undefined && answers[q.id] !== '' &&
    !(Array.isArray(answers[q.id]) && (answers[q.id] as string[]).length === 0)
  const canProceed = !q.required || answered

  const setAnswer = (val: string | string[] | number) => {
    setAnswers((prev) => ({ ...prev, [q.id]: val }))
  }

  const handleSubmit = async () => {
    setSubmitting(true)
    setError('')
    try {
      await submitSurvey(answers)
      localStorage.removeItem(STORAGE_KEY)
      localStorage.setItem(SUBMITTED_KEY, 'true')
      navigate('/umfrage/danke', { replace: true })
    } catch {
      setError('Absenden fehlgeschlagen – versuch\u2019s nochmal')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="page survey">
      <ProgressBar current={currentIdx + 1} total={questions.length} />
      <h2 className="survey__question">{q.text}</h2>

      <div className="survey__body">
        {q.type === 'single' && q.options && (
          <SingleChoice options={q.options} value={answers[q.id] as string} onChange={setAnswer} />
        )}
        {q.type === 'multi' && q.options && (
          <MultiChoice options={q.options} value={answers[q.id] as string[]} onChange={setAnswer} />
        )}
        {q.type === 'scale' && q.config && (
          <ScaleQuestion config={q.config as ScaleConfig} value={answers[q.id] as number} onChange={setAnswer} />
        )}
        {q.type === 'estimate' && (
          <EstimateSlider value={answers[q.id] as number} onChange={setAnswer} />
        )}
      </div>

      {error && <p className="survey__error">{error}</p>}

      <div className="survey__nav">
        {currentIdx > 0 && (
          <Button variant="secondary" onClick={() => setCurrentIdx((i) => i - 1)}>
            Zurück
          </Button>
        )}
        {isLast ? (
          <Button onClick={handleSubmit} disabled={!canProceed || submitting}>
            {submitting ? 'Wird gesendet...' : 'Absenden'}
          </Button>
        ) : (
          <Button onClick={() => setCurrentIdx((i) => i + 1)} disabled={!canProceed}>
            Weiter
          </Button>
        )}
      </div>
    </div>
  )
}
