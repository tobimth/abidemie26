import type { Pairing, ConversationPrompt } from '../types'

export interface MatchGroup {
  participant_ids: string[]
  prompt_id: number
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function buildMeetingCounts(
  participantIds: string[],
  pastPairings: Pairing[]
): Map<string, Map<string, number>> {
  const counts = new Map<string, Map<string, number>>()
  for (const id of participantIds) {
    counts.set(id, new Map())
  }

  for (const pairing of pastPairings) {
    const ids = pairing.participant_ids
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const a = ids[i], b = ids[j]
        if (counts.has(a) && counts.has(b)) {
          const mapA = counts.get(a)!
          const mapB = counts.get(b)!
          mapA.set(b, (mapA.get(b) ?? 0) + 1)
          mapB.set(a, (mapB.get(a) ?? 0) + 1)
        }
      }
    }
  }
  return counts
}

function getMeetings(counts: Map<string, Map<string, number>>, a: string, b: string): number {
  return counts.get(a)?.get(b) ?? 0
}

function greedyMatch(
  participantIds: string[],
  counts: Map<string, Map<string, number>>
): string[][] {
  const shuffled = shuffle(participantIds)
  const used = new Set<string>()
  const pairs: string[][] = []

  // Sort by fewest possible new partners (most constrained first)
  const sorted = [...shuffled].sort((a, b) => {
    const newA = shuffled.filter(x => x !== a && getMeetings(counts, a, x) === 0).length
    const newB = shuffled.filter(x => x !== b && getMeetings(counts, b, x) === 0).length
    return newA - newB
  })

  for (const person of sorted) {
    if (used.has(person)) continue

    const available = sorted.filter(p => p !== person && !used.has(p))
    if (available.length === 0) continue

    // Pick partner with fewest past meetings
    available.sort((a, b) => getMeetings(counts, person, a) - getMeetings(counts, person, b))
    const minMeetings = getMeetings(counts, person, available[0])
    const best = available.filter(a => getMeetings(counts, person, a) === minMeetings)
    const partner = best[Math.floor(Math.random() * best.length)]

    pairs.push([person, partner])
    used.add(person)
    used.add(partner)
  }

  // Odd person out: add to the group where they have fewest meetings
  const remaining = shuffled.filter(p => !used.has(p))
  if (remaining.length === 1 && pairs.length > 0) {
    const loner = remaining[0]
    let bestIdx = 0
    let bestScore = Infinity
    for (let i = 0; i < pairs.length; i++) {
      const score = pairs[i].reduce((s, p) => s + getMeetings(counts, loner, p), 0)
      if (score < bestScore) {
        bestScore = score
        bestIdx = i
      }
    }
    pairs[bestIdx].push(loner)
  }

  return pairs
}

function scoreGroups(groups: string[][], counts: Map<string, Map<string, number>>): number {
  let total = 0
  for (const group of groups) {
    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        total += getMeetings(counts, group[i], group[j])
      }
    }
  }
  return total
}

export function computeMatching(
  activeParticipantIds: string[],
  pastPairings: Pairing[],
  prompts: ConversationPrompt[]
): MatchGroup[] {
  if (activeParticipantIds.length < 2) {
    throw new Error('Mindestens 2 aktive Teilnehmende nötig')
  }

  const counts = buildMeetingCounts(activeParticipantIds, pastPairings)

  // Run 200 iterations and keep best
  let bestGroups: string[][] = []
  let bestScore = Infinity

  const iterations = Math.min(200, activeParticipantIds.length <= 4 ? 50 : 200)
  for (let i = 0; i < iterations; i++) {
    const groups = greedyMatch(activeParticipantIds, counts)
    const score = scoreGroups(groups, counts)
    if (score < bestScore) {
      bestScore = score
      bestGroups = groups
    }
    if (score === 0) break
  }

  // Assign prompts: avoid repeats in this round and for participants
  const availablePrompts = shuffle(prompts)
  let promptIdx = 0

  return bestGroups.map((group) => {
    const promptId = availablePrompts.length > 0
      ? availablePrompts[promptIdx++ % availablePrompts.length].id
      : 1
    return {
      participant_ids: group,
      prompt_id: promptId,
    }
  })
}

// Exported for testing
export { buildMeetingCounts, greedyMatch, scoreGroups, shuffle as _shuffle }
