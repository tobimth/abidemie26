import { getServerTime } from './api'

let serverOffset = 0

export async function syncServerTime(): Promise<void> {
  try {
    const before = Date.now()
    const serverDate = await getServerTime()
    const after = Date.now()
    const roundTrip = after - before
    serverOffset = serverDate.getTime() - before - roundTrip / 2
  } catch {
    serverOffset = 0
  }
}

export function getServerNow(): Date {
  return new Date(Date.now() + serverOffset)
}

export function getRemainingSeconds(endsAt: string): number {
  const end = new Date(endsAt).getTime()
  const now = getServerNow().getTime()
  return Math.max(0, Math.floor((end - now) / 1000))
}

export function formatCountdown(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60)
  const s = totalSeconds % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}
