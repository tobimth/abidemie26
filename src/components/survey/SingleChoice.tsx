import './SurveyQuestion.css'

interface Props {
  options: { id: string; label: string }[]
  value: string | undefined
  onChange: (val: string) => void
}

export function SingleChoice({ options, value, onChange }: Props) {
  return (
    <div className="survey-options">
      {options.map((opt) => (
        <button
          key={opt.id}
          className={`survey-option ${value === opt.id ? 'survey-option--selected' : ''}`}
          onClick={() => onChange(opt.id)}
          type="button"
        >
          {opt.label}
        </button>
      ))}
    </div>
  )
}
