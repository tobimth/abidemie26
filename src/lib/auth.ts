import { supabase } from './supabase'

export async function ensureAnonymousSession(): Promise<string> {
  const { data: { session } } = await supabase.auth.getSession()
  if (session?.user) return session.user.id

  const { data, error } = await supabase.auth.signInAnonymously()
  if (error) throw new Error('Anmeldung fehlgeschlagen: ' + error.message)
  return data.user!.id
}

export async function joinEvent(password: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('join_event', { password })
  if (error) throw new Error(error.message)
  return data as boolean
}

export async function checkMembership(): Promise<boolean> {
  const { data, error } = await supabase.rpc('is_member')
  if (error) return false
  return data as boolean
}

export async function becomeAdmin(password: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('become_admin', { password })
  if (error) throw new Error(error.message)
  return data as boolean
}

export async function checkAdmin(): Promise<boolean> {
  const { data, error } = await supabase.rpc('is_admin')
  if (error) return false
  return data as boolean
}
