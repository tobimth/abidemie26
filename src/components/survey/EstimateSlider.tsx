import './SurveyQuestion.css'

interface Props {
  value: number | undefined
  onChange: (val: number) => void
}

export function EstimateSlider({ value = 50, onChange }: Props) {
  return (
    <div className="estimate-slider">
      <div className="estimate-value">{value} %</div>
      <input
        type="range"
        min={0}
        max={100}
        step={1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="estimate-range"
      />
      <div className="scale-labels">
        <span>0 %</span>
        <span>100 %</span>
      </div>
    </div>
  )
}
