export interface Question {
  id: string
  edition: number
  position: number
  text: string
  type: 'single' | 'multi' | 'scale' | 'estimate'
  options: { id: string; label: string }[] | null
  config: ScaleConfig | EstimateConfig | null
  required: boolean
  active: boolean
}

export interface ScaleConfig {
  min: number
  max: number
  minLabel: string
  maxLabel: string
}

export interface EstimateConfig {
  target: {
    question_id: string
    option_ids: string[]
  }
}

export type Answers = Record<string, string | string[] | number>

export interface StatItem {
  question_id: string
  question_text: string
  type: string
  options?: { id: string; label: string }[]
  config?: ScaleConfig | EstimateConfig | null
  counts?: Record<string, number>
  percentages?: Record<string, number>
  distribution?: Record<string, number>
  mean?: number
  estimated_mean?: number
  actual_value?: number
}

export interface Stats {
  revealed: boolean
  total_responses?: number
  questions?: StatItem[]
}

export interface Participant {
  id: string
  edition: number
  user_id: string | null
  full_name: string
  name_normalized: string
  status: 'active' | 'paused'
  created_at: string
}

export interface Round {
  id: string
  edition: number
  number: number
  started_at: string
  ends_at: string
}

export interface Pairing {
  id: string
  round_id: string
  participant_ids: string[]
  prompt_id: number | null
}

export interface ConversationPrompt {
  id: number
  text: string
  active: boolean
}

export interface EventState {
  id: number
  edition: number
  stats_revealed: boolean
  round_duration_minutes: number
  speeddating_open: boolean
}
