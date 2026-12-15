import { addDays, isScheduledOn, todayIn, weekdayOf, type Weekday } from '@/lib/habits/schedule'
import type { Completion, Habit, HabitsState } from '@/lib/habits/types'

/**
 * MOCK DATA — deleted when Supabase lands.
 *
 * Everything is built relative to "today" so streaks and rates look alive on
 * any day, and it is deterministic (no Math.random) so reloads look the same.
 *
 * Scenarios are picked with `?mock=` on a hard page load:
 *   (none)  a lived-in account
 *   new     onboarding not completed, no habits    → exercises /onboarding
 *   empty   onboarded, no habits                   → "You have not added any habits yet."
 *   quiet   habits, but none due today             → "No habits are scheduled for today."
 */
export type Scenario = 'default' | 'new' | 'empty' | 'quiet'

export function scenarioFrom(search: string): Scenario {
  const value = new URLSearchParams(search).get('mock')
  return value === 'new' || value === 'empty' || value === 'quiet' ? value : 'default'
}

type Spec = {
  id: string
  presetSlug: string | null
  title: string
  daysOfWeek: Weekday[]
  reminderTime: string | null
  startedDaysAgo: number
  archivedDaysAgo?: number
  /** Was the k-th most recent scheduled occurrence completed? k = 0 is the newest (today, if due). */
  done: (k: number) => boolean
}

const ALL: Weekday[] = [0, 1, 2, 3, 4, 5, 6]

const DEFAULT_SPECS: Spec[] = [
  {
    // Done today, 15-long streak.
    id: 'h-adhkar-morning',
    presetSlug: 'adhkar-morning',
    title: 'Morning Adhkar',
    daysOfWeek: ALL,
    reminderTime: '05:30',
    startedDaysAgo: 45,
    done: (k) => k <= 14 || (k > 15 && k % 4 !== 0),
  },
  {
    // Not done yet today — the streak of 5 must survive that.
    id: 'h-quran',
    presetSlug: 'quran',
    title: 'Read Qur’an',
    daysOfWeek: ALL,
    reminderTime: '21:00',
    startedDaysAgo: 60,
    done: (k) => (k === 0 ? false : k <= 5 || (k > 6 && k % 5 !== 0)),
  },
  {
    // A stored Arabic title: titles are never retranslated (SPECS §7.6).
    id: 'h-adhkar-evening',
    presetSlug: 'adhkar-evening',
    title: 'أذكار المساء',
    daysOfWeek: ALL,
    reminderTime: '17:45',
    startedDaysAgo: 30,
    done: (k) => k === 1 || k === 2 || (k > 3 && k % 2 === 0),
  },
  {
    // A weekly streak, with one missed Friday behind it.
    id: 'h-kahf',
    presetSlug: 'kahf',
    title: 'Read Surah Al-Kahf',
    daysOfWeek: [5],
    reminderTime: '08:00',
    startedDaysAgo: 70,
    done: (k) => k !== 2,
  },
  {
    id: 'h-fast',
    presetSlug: 'fast-mon-thu',
    title: 'Fast Monday & Thursday',
    daysOfWeek: [1, 4],
    reminderTime: null,
    startedDaysAgo: 50,
    done: (k) => k % 6 !== 4,
  },
  {
    // A custom, brand-new habit: streak zero.
    id: 'h-walk',
    presetSlug: null,
    title: 'Walk after Asr',
    daysOfWeek: [1, 2, 3, 4, 5],
    reminderTime: '16:30',
    startedDaysAgo: 3,
    done: () => false,
  },
  {
    id: 'h-juz-amma',
    presetSlug: null,
    title: 'Memorize Juz ʿAmma',
    daysOfWeek: ALL,
    reminderTime: null,
    startedDaysAgo: 80,
    archivedDaysAgo: 12,
    done: (k) => (k >= 1 && k <= 28) || (k > 30 && k % 3 === 0),
  },
]

/** Two habits, neither due today. */
function quietSpecs(todayWeekday: Weekday): Spec[] {
  return [
    {
      id: 'h-kahf',
      presetSlug: 'kahf',
      title: 'Read Surah Al-Kahf',
      daysOfWeek: [((todayWeekday + 1) % 7) as Weekday],
      reminderTime: '08:00',
      startedDaysAgo: 20,
      done: () => false,
    },
    {
      id: 'h-fast',
      presetSlug: 'fast-mon-thu',
      title: 'Fast Monday & Thursday',
      daysOfWeek: [((todayWeekday + 2) % 7) as Weekday],
      reminderTime: null,
      startedDaysAgo: 20,
      done: () => false,
    },
  ]
}

export function buildState(now: Date, timezone: string, scenario: Scenario): HabitsState {
  const today = todayIn(timezone, now)
  const profile = { timezone, onboardingCompleted: scenario !== 'new' }
  if (scenario === 'new' || scenario === 'empty') return { profile, habits: [], completions: [] }

  const specs = scenario === 'quiet' ? quietSpecs(weekdayOf(today)) : DEFAULT_SPECS
  const habits: Habit[] = []
  const completions: Completion[] = []

  specs.forEach((spec, i) => {
    const startDate = addDays(today, -spec.startedDaysAgo)
    const archivedOn = spec.archivedDaysAgo === undefined ? null : addDays(today, -spec.archivedDaysAgo)
    const createdAt = `${startDate}T07:${String(i).padStart(2, '0')}:00.000Z`

    habits.push({
      id: spec.id,
      presetSlug: spec.presetSlug,
      title: spec.title,
      daysOfWeek: spec.daysOfWeek,
      earlierSchedules: [],
      reminderTime: spec.reminderTime,
      startDate,
      createdAt,
      updatedAt: createdAt,
      archivedAt: archivedOn ? `${archivedOn}T12:00:00.000Z` : null,
    })

    let k = 0
    for (let d = archivedOn ?? today; d >= startDate; d = addDays(d, -1)) {
      if (!isScheduledOn(spec, d)) continue
      if (spec.done(k)) {
        completions.push({
          id: `c-${spec.id}-${d}`,
          habitId: spec.id,
          occurrenceDate: d,
          // Today's completions look recent; older ones sit mid-morning.
          completedAt: d === today ? new Date(now.getTime() - 25 * 60_000).toISOString() : `${d}T08:30:00.000Z`,
          timezoneAtCompletion: timezone,
        })
      }
      k++
    }
  })

  return { profile, habits, completions }
}
