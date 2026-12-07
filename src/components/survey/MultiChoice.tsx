import './SurveyQuestion.css'

interface Props {
  options: { id: string; label: string }[]
  value: string[] | undefined
  onChange: (val: string[]) => void
}

export function MultiChoice({ options, value = [], onChange }: Props) {
  const toggle = (id: string) => {
    if (value.includes(id)) {
      onChange(value.filter((v) => v !== id))
    } else {
      onChange([...value, id])
    }
  }

  return (
    <div className="survey-options">
      {options.map((opt) => (
        <button
          key={opt.id}
          className={`survey-option ${value.includes(opt.id) ? 'survey-option--selected' : ''}`}
          onClick={() => toggle(opt.id)}
          type="button"
        >
          {opt.label}
        </button>
      ))}
      <p className="survey-hint">Mehrfachauswahl möglich</p>
    </div>
  )
}
