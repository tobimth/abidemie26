import { useEffect, useState, useCallback, useRef } from 'react'
import { supabase } from './supabase'
import { getEventState, getCurrentRound, getPairingsForRound, getParticipants } from './api'
import type { EventState, Round, Pairing, Participant } from '../types'

function useRealtimeRefresh<T>(
  fetcher: () => Promise<T>,
  tableKey: string,
  initialValue: T,
  pollIntervalMs = 5000
): { data: T; loading: boolean; refresh: () => void } {
  const [data, setData] = useState<T>(initialValue)
  const [loading, setLoading] = useState(true)
  const fetcherRef = useRef(fetcher)
  fetcherRef.current = fetcher

  const refresh = useCallback(() => {
    fetcherRef.current().then(setData).catch(console.error).finally(() => setLoading(false))
  }, [])

  // Re-fetch when fetcher identity changes (e.g. roundId changes)
  const prevFetcherRef = useRef(fetcher)
  useEffect(() => {
    if (prevFetcherRef.current !== fetcher) {
      prevFetcherRef.current = fetcher
      refresh()
    }
  }, [fetcher, refresh])

  useEffect(() => {
    refresh()

    // Realtime subscriptions
    const tables = tableKey.split(',')
    const channels = tables.map((table) =>
      supabase
        .channel(`realtime-${table}-${Math.random()}`)
        .on('postgres_changes', { event: '*', schema: 'public', table }, () => refresh())
        .subscribe()
    )

    // Polling fallback (Realtime kann auf Handys unzuverlässig sein)
    const poll = setInterval(refresh, pollIntervalMs)

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      channels.forEach((ch) => supabase.removeChannel(ch))
      clearInterval(poll)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [refresh, tableKey, pollIntervalMs])

  return { data, loading, refresh }
}

export function useEventState() {
  return useRealtimeRefresh<EventState | null>(getEventState, 'event_state', null)
}

export function useCurrentRound() {
  return useRealtimeRefresh<Round | null>(getCurrentRound, 'rounds', null, 3000)
}

export function useParticipants() {
  return useRealtimeRefresh<Participant[]>(getParticipants, 'participants', [])
}

export function usePairings(roundId: string | null) {
  const fetcher = useCallback(
    () => (roundId ? getPairingsForRound(roundId) : Promise.resolve([])),
    [roundId]
  )
  return useRealtimeRefresh<Pairing[]>(fetcher, 'pairings', [], 3000)
}
