/**
 * Lasttest-Skript: Erzeugt 40 anonyme Sessions, fuellt die Umfrage aus
 * und meldet 30 Leute fuers Speed-Dating an.
 *
 * Ausfuehren: npx tsx scripts/simulate.ts
 *
 * Voraussetzung: .env.local mit VITE_SUPABASE_URL und VITE_SUPABASE_ANON_KEY
 */

import { createClient } from '@supabase/supabase-js'
import { readFileSync } from 'fs'
import { resolve } from 'path'

// Load env
const envPath = resolve(import.meta.dirname ?? '.', '../.env.local')
const envContent = readFileSync(envPath, 'utf-8')
const env: Record<string, string> = {}
for (const line of envContent.split('\n')) {
  const match = line.match(/^(\w+)=(.*)$/)
  if (match) env[match[1]] = match[2]
}

const SUPABASE_URL = env.VITE_SUPABASE_URL
const SUPABASE_KEY = env.VITE_SUPABASE_ANON_KEY
const EVENT_PASSWORD = 'abi21' // Dev password

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('Missing SUPABASE_URL or SUPABASE_KEY in .env.local')
  process.exit(1)
}

const NAMES = [
  'Anna Schmidt', 'Ben Mueller', 'Clara Fischer', 'David Weber', 'Emma Becker',
  'Felix Hoffmann', 'Greta Schulz', 'Hans Koch', 'Ida Richter', 'Jonas Wolf',
  'Klara Braun', 'Lukas Hartmann', 'Mia Zimmermann', 'Nils Krueger', 'Olivia Lange',
  'Paul Werner', 'Quin Meier', 'Rosa Schmitt', 'Simon Neumann', 'Tina Schwarz',
  'Udo Klein', 'Vera Schroeder', 'Willi Baumann', 'Xenia Vogt', 'Yannik Sommer',
  'Zara Winter', 'Anton Haas', 'Bianca Kraus', 'Carl Engel', 'Diana Horn',
  'Erik Sauer', 'Fiona Pfeiffer', 'Georg Roth', 'Hanna Lorenz', 'Ivan Scholz',
  'Jana Vogel', 'Kevin Brandt', 'Lena Huber', 'Max Ludwig', 'Nina Albrecht'
]

const DEGREE_OPTIONS = ['abi', 'apprenticeship', 'bachelor', 'master', 'state_exam', 'phd']
const ACTIVITY_OPTIONS = ['study', 'apprenticeship', 'job_full', 'job_part', 'self_employed', 'parental_leave', 'orientation']
const YES_NO = ['yes', 'no']
const LOCATION_OPTIONS = ['kaarst', 'nrw', 'other_state', 'abroad']
const LIVING_OPTIONS = ['parents', 'wg', 'alone', 'partner']
const RELATIONSHIP_OPTIONS = ['single', 'relationship', 'engaged', 'married']
const CONTACTS_OPTIONS = ['zero', 'one_three', 'four_ten', 'more_ten']

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

function pickMulti<T>(arr: T[], min = 1, max = 3): T[] {
  const n = Math.min(min + Math.floor(Math.random() * (max - min + 1)), arr.length)
  const shuffled = [...arr].sort(() => Math.random() - 0.5)
  return shuffled.slice(0, n)
}

function randomAnswers(): Record<string, unknown> {
  return {
    degree: pick(DEGREE_OPTIONS),
    activities: pickMulti(ACTIVITY_OPTIONS),
    switched: pick(YES_NO),
    location: pick(LOCATION_OPTIONS),
    living: pick(LIVING_OPTIONS),
    abroad: pick(YES_NO),
    relationship: pick(RELATIONSHIP_OPTIONS),
    kids: pick(YES_NO),
    pet: pick(YES_NO),
    contacts: pick(CONTACTS_OPTIONS),
    fulfilment: Math.floor(Math.random() * 5) + 1,
    est_bachelor: Math.floor(Math.random() * 101),
    est_fulltime: Math.floor(Math.random() * 101),
  }
}

async function main() {
  console.log(`Simulating with ${NAMES.length} users...`)

  for (let i = 0; i < NAMES.length; i++) {
    const client = createClient(SUPABASE_URL, SUPABASE_KEY)
    const { error: authErr } = await client.auth.signInAnonymously()
    if (authErr) { console.error(`Auth error for ${NAMES[i]}:`, authErr); continue }

    // Join event
    const { data: joined, error: joinErr } = await client.rpc('join_event', { password: EVENT_PASSWORD })
    if (joinErr || !joined) { console.error(`Join error for ${NAMES[i]}:`, joinErr); continue }

    // Submit survey
    const { error: surveyErr } = await client.rpc('submit_survey', { answers: randomAnswers() })
    if (surveyErr) console.error(`Survey error for ${NAMES[i]}:`, surveyErr)

    // First 30 join speed dating
    if (i < 30) {
      const { error: claimErr } = await client.rpc('claim_participant', { full_name: NAMES[i] })
      if (claimErr) console.error(`Claim error for ${NAMES[i]}:`, claimErr)
    }

    console.log(`  [${i + 1}/${NAMES.length}] ${NAMES[i]} ${i < 30 ? '(+ Speed-Dating)' : '(nur Umfrage)'}`)
  }

  console.log('Done!')
}

main().catch(console.error)
