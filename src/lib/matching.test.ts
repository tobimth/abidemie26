import { describe, it, expect } from 'vitest'
import { computeMatching } from './matching'
import type { Pairing, ConversationPrompt } from '../types'

const prompts: ConversationPrompt[] = [
  { id: 1, text: 'Frage 1', active: true },
  { id: 2, text: 'Frage 2', active: true },
  { id: 3, text: 'Frage 3', active: true },
]

function makeIds(n: number): string[] {
  return Array.from({ length: n }, (_, i) => `p${i + 1}`)
}

function groupsToPairings(groups: { participant_ids: string[]; prompt_id: number }[], roundId = 'r1'): Pairing[] {
  return groups.map((g, i) => ({
    id: `pairing-${i}`,
    round_id: roundId,
    participant_ids: g.participant_ids,
    prompt_id: g.prompt_id,
  }))
}

describe('computeMatching', () => {
  it('throws with fewer than 2 participants', () => {
    expect(() => computeMatching(['p1'], [], prompts)).toThrow('Mindestens 2')
    expect(() => computeMatching([], [], prompts)).toThrow('Mindestens 2')
  })

  it('handles 2 participants', () => {
    const result = computeMatching(['p1', 'p2'], [], prompts)
    expect(result).toHaveLength(1)
    expect(result[0].participant_ids.sort()).toEqual(['p1', 'p2'])
  })

  it('handles 3 participants (one triple)', () => {
    const result = computeMatching(['p1', 'p2', 'p3'], [], prompts)
    expect(result).toHaveLength(1)
    expect(result[0].participant_ids.sort()).toEqual(['p1', 'p2', 'p3'])
  })

  it('handles even number - everyone is matched exactly once', () => {
    const ids = makeIds(10)
    const result = computeMatching(ids, [], prompts)
    const allIds = result.flatMap((g) => g.participant_ids).sort()
    expect(allIds).toEqual(ids.sort())
    // All groups are pairs
    result.forEach((g) => expect(g.participant_ids.length).toBe(2))
  })

  it('handles odd number - one triple, rest pairs', () => {
    const ids = makeIds(11)
    const result = computeMatching(ids, [], prompts)
    const allIds = result.flatMap((g) => g.participant_ids).sort()
    expect(allIds).toEqual(ids.sort())
    const triples = result.filter((g) => g.participant_ids.length === 3)
    const pairs = result.filter((g) => g.participant_ids.length === 2)
    expect(triples).toHaveLength(1)
    expect(pairs).toHaveLength(4)
  })

  it('minimizes repeats over 5 rounds with 20 participants', () => {
    const ids = makeIds(20)
    let allPairings: Pairing[] = []

    for (let round = 0; round < 5; round++) {
      const groups = computeMatching(ids, allPairings, prompts)
      allPairings = [...allPairings, ...groupsToPairings(groups, `r${round}`)]
    }

    // With 20 people and 5 rounds, each person meets 5 others
    // With 190 possible pairs and only 50 meetings, there should be 0 repeats
    const uniquePairs = new Set<string>()
    for (const p of allPairings) {
      for (let i = 0; i < p.participant_ids.length; i++) {
        for (let j = i + 1; j < p.participant_ids.length; j++) {
          const key = [p.participant_ids[i], p.participant_ids[j]].sort().join('-')
          uniquePairs.add(key)
        }
      }
    }
    // Total pair encounters = scoreGroups on all pairings
    // Repeats = total encounters - unique pairs
    let totalEncounters = 0
    for (const p of allPairings) {
      for (let i = 0; i < p.participant_ids.length; i++) {
        for (let j = i + 1; j < p.participant_ids.length; j++) {
          totalEncounters++
        }
      }
    }
    const repeats = totalEncounters - uniquePairs.size
    expect(repeats).toBe(0)
  })

  it('assigns prompt_id to each group', () => {
    const result = computeMatching(makeIds(6), [], prompts)
    result.forEach((g) => {
      expect(typeof g.prompt_id).toBe('number')
    })
  })

  it('paused participants are not included (caller filters)', () => {
    // The function only receives active IDs, filtering is caller's job
    const active = makeIds(4)
    const result = computeMatching(active, [], prompts)
    const allIds = result.flatMap((g) => g.participant_ids).sort()
    expect(allIds).toEqual(active.sort())
  })
})
