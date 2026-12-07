import { supabase } from './supabase'
import type { Question, Stats, Participant, Round, Pairing, ConversationPrompt, EventState } from '../types'
import { EDITION } from '../config'

export async function getEventState(): Promise<EventState> {
  const { data, error } = await supabase
    .from('event_state')
    .select('*')
    .eq('id', 1)
    .single()
  if (error) throw new Error(error.message)
  return data
}

export async function getSurveyQuestions(): Promise<Question[]> {
  const { data, error } = await supabase
    .from('survey_questions')
    .select('*')
    .eq('edition', EDITION)
    .eq('active', true)
    .order('position')
  if (error) throw new Error(error.message)
  return data ?? []
}

export async function submitSurvey(answers: Record<string, unknown>): Promise<void> {
  const { error } = await supabase.rpc('submit_survey', { answers })
  if (error) throw new Error(error.message)
}

export async function getStats(): Promise<Stats> {
  const { data, error } = await supabase.rpc('get_stats')
  if (error) throw new Error(error.message)
  return data as Stats
}

export async function getResponseCount(): Promise<number> {
  const { data, error } = await supabase.rpc('get_response_count')
  if (error) throw new Error(error.message)
  return data as number
}

export async function claimParticipant(fullName: string): Promise<Participant> {
  const { data, error } = await supabase.rpc('claim_participant', { full_name: fullName })
  if (error) throw new Error(error.message)
  return data as Participant
}

export async function setMyStatus(status: 'active' | 'paused'): Promise<void> {
  const { error } = await supabase.rpc('set_my_status', { status })
  if (error) throw new Error(error.message)
}

export async function getParticipants(): Promise<Participant[]> {
  const { data, error } = await supabase
    .from('participants')
    .select('*')
    .eq('edition', EDITION)
    .order('full_name')
  if (error) throw new Error(error.message)
  return data ?? []
}

export async function getCurrentRound(): Promise<Round | null> {
  const { data, error } = await supabase
    .from('rounds')
    .select('*')
    .eq('edition', EDITION)
    .order('number', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return data
}

export async function getPairingsForRound(roundId: string): Promise<Pairing[]> {
  const { data, error } = await supabase
    .from('pairings')
    .select('*')
    .eq('round_id', roundId)
  if (error) throw new Error(error.message)
  return data ?? []
}

export async function getAllPairings(): Promise<Pairing[]> {
  const { data, error } = await supabase
    .from('pairings')
    .select('*, rounds!inner(edition)')
    .eq('rounds.edition', EDITION)
  if (error) throw new Error(error.message)
  return data ?? []
}

export async function getConversationPrompts(): Promise<ConversationPrompt[]> {
  const { data, error } = await supabase
    .from('conversation_prompts')
    .select('*')
    .eq('active', true)
  if (error) throw new Error(error.message)
  return data ?? []
}

export async function adminSetReveal(revealed: boolean): Promise<void> {
  const { error } = await supabase.rpc('admin_set_reveal', { revealed })
  if (error) throw new Error(error.message)
}

export async function adminStartRound(groups: { participant_ids: string[]; prompt_id: number }[]): Promise<string> {
  const { data, error } = await supabase.rpc('admin_start_round', { groups })
  if (error) throw new Error(error.message)
  return data as string
}

export async function adminSetSpeeddating(open: boolean): Promise<void> {
  const { error } = await supabase.rpc('admin_set_speeddating', { is_open: open })
  if (error) throw new Error(error.message)
}

export async function adminSetParticipantStatus(id: string, status: 'active' | 'paused'): Promise<void> {
  const { error } = await supabase.rpc('admin_set_participant_status', { participant_id: id, new_status: status })
  if (error) throw new Error(error.message)
}

export async function getServerTime(): Promise<Date> {
  const { data, error } = await supabase.rpc('get_server_time')
  if (error) throw new Error(error.message)
  return new Date(data as string)
}
