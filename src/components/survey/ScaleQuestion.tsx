import type { ScaleConfig } from '../../types'
import './SurveyQuestion.css'

interface Props {
  config: ScaleConfig
  value: number | undefined
  onChange: (val: number) => void
}

export function ScaleQuestion({ config, value, onChange }: Props) {
  const values = []
  for (let i = config.min; i <= config.max; i++) values.push(i)

  return (
    <div className="scale-question">
      <div className="scale-labels">
        <span>{config.minLabel}</span>
        <span>{config.maxLabel}</span>
      </div>
      <div className="scale-buttons">
        {values.map((v) => (
          <button
            key={v}
            className={`scale-btn ${value === v ? 'scale-btn--selected' : ''}`}
            onClick={() => onChange(v)}
            type="button"
          >
            {v}
          </button>
        ))}
      </div>
    </div>
  )
}
