import { useMemo, useSyncExternalStore } from 'react'

import {
  isScheduledOn,
  normalizeDays,
  todayIn,
  validateHabitInput,
  withScheduleChange,
  type HabitInputError,
} from '@/lib/habits/schedule'
import type { Completion, Habit, HabitInput, HabitsState, ISODate, Profile } from '@/lib/habits/types'
import { buildState, scenarioFrom } from '@/lib/mock/seed'

/**
 * MOCK DATA LAYER — the only module that gets replaced when Supabase lands.
 *
 * It is a module-level external store read through `useSyncExternalStore`:
 *   • the server snapshot is `loading`, so prerendering never touches the clock,
 *     localStorage or the browser timezone (required by `cacheComponents`);
 *   • the first client read builds the mock state, so there is no provider and
 *     no setState-in-effect;
 *   • state is in memory only — a hard reload resets to the seed.
 *
 * The surface (hooks + actions) mirrors what the real data layer must offer.
 * `completeHabit` re-derives "today" itself, exactly like the `complete_habit`
 * database function: the caller's clock is never the authority (SPECS §7.4).
 */

export type HabitsView = { status: 'loading' } | ({ status: 'ready' } & HabitsState)
export type ReadyHabits = Extract<HabitsView, { status: 'ready' }>

const LOADING: HabitsView = { status: 'loading' }
const listeners = new Set<() => void>()
let view: ReadyHabits | null = null

function subscribe(onChange: () => void) {
  listeners.add(onChange)
  return () => {
    listeners.delete(onChange)
  }
}

function init(): ReadyHabits {
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  const state = buildState(new Date(), timezone, scenarioFrom(window.location.search))
  view = { status: 'ready', ...state }
  return view
}

function current(): ReadyHabits {
  return view ?? init()
}

function commit(next: HabitsState) {
  view = { status: 'ready', ...next }
  for (const listener of listeners) listener()
}

// ── Reads ──────────────────────────────────────────────────────────────────

export function useHabits(): HabitsView {
  return useSyncExternalStore(subscribe, current, () => LOADING)
}

function subscribeClock(onChange: () => void) {
  // "Today" can change while the page stays open: re-read on focus, tab
  // visibility and a slow tick. This is also the hook where a real data layer
  // would refetch on focus (SPECS §7.3).
  const unsubscribe = subscribe(onChange)
  window.addEventListener('focus', onChange)
  document.addEventListener('visibilitychange', onChange)
  const timer = setInterval(onChange, 60_000)
  return () => {
    unsubscribe()
    window.removeEventListener('focus', onChange)
    document.removeEventListener('visibilitychange', onChange)
    clearInterval(timer)
  }
}

function readToday(): ISODate {
  return todayIn(current().profile.timezone, new Date())
}

/** The user's current local date, or null until the browser is available. */
export function useToday(): ISODate | null {
  return useSyncExternalStore(subscribeClock, readToday, () => null)
}

export type AppData = ReadyHabits & { today: ISODate }

/** Everything a screen needs, or null while it isn't available yet (server render, first paint). */
export function useAppData(): AppData | null {
  const data = useHabits()
  const today = useToday()
  return useMemo(
    () => (data.status === 'ready' && today !== null ? { ...data, today } : null),
    [data, today],
  )
}

// ── Actions ────────────────────────────────────────────────────────────────

function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export type CompleteError = 'not_found' | 'archived' | 'not_scheduled' | 'before_start'
export type CompleteResult =
  | { ok: true; completion: Completion }
  | { ok: false; error: CompleteError }

/** Mirrors `complete_habit(habit_id)` (SPECS §7.4). Completing twice is a success, not an error. */
export function completeHabit(habitId: string): CompleteResult {
  const state = current()
  const habit = state.habits.find((h) => h.id === habitId)
  if (!habit) return { ok: false, error: 'not_found' }
  if (habit.archivedAt) return { ok: false, error: 'archived' }

  const now = new Date()
  const today = todayIn(state.profile.timezone, now)
  if (!isScheduledOn(habit, today)) return { ok: false, error: 'not_scheduled' }
  if (today < habit.startDate) return { ok: false, error: 'before_start' }

  const existing = state.completions.find((c) => c.habitId === habitId && c.occurrenceDate === today)
  if (existing) return { ok: true, completion: existing }

  const completion: Completion = {
    id: newId(),
    habitId,
    occurrenceDate: today,
    completedAt: now.toISOString(),
    timezoneAtCompletion: state.profile.timezone,
  }
  commit({ ...state, completions: [...state.completions, completion] })
  return { ok: true, completion }
}

export type HabitResult =
  | { ok: true; habit: Habit }
  | { ok: false; error: HabitInputError | 'not_found' }

function clean(input: HabitInput): HabitInput {
  return { ...input, title: input.title.trim(), daysOfWeek: normalizeDays(input.daysOfWeek) }
}

function buildHabit(input: HabitInput, profile: Profile, now: Date): Habit {
  const stamp = now.toISOString()
  return {
    id: newId(),
    ...clean(input),
    earlierSchedules: [],
    // Written once, from the profile timezone, never recomputed (SPECS §10.3).
    startDate: todayIn(profile.timezone, now),
    createdAt: stamp,
    updatedAt: stamp,
    archivedAt: null,
  }
}

export function createHabit(input: HabitInput): HabitResult {
  const error = validateHabitInput(input)
  if (error) return { ok: false, error }
  const state = current()
  const habit = buildHabit(input, state.profile, new Date())
  commit({ ...state, habits: [...state.habits, habit] })
  return { ok: true, habit }
}

export function updateHabit(id: string, input: HabitInput): HabitResult {
  const error = validateHabitInput(input)
  if (error) return { ok: false, error }
  const state = current()
  const existing = state.habits.find((h) => h.id === id)
  if (!existing) return { ok: false, error: 'not_found' }
  // Completions are untouched: history is immutable (SPECS §7.6). New weekdays apply from today
  // on; the old ones keep judging every earlier date, so earned streaks and rates don't move.
  const now = new Date()
  const edited = clean(input)
  const habit: Habit = {
    ...existing,
    ...edited,
    earlierSchedules: withScheduleChange(existing.earlierSchedules, {
      startDate: existing.startDate,
      oldDays: existing.daysOfWeek,
      newDays: edited.daysOfWeek,
      effectiveFrom: todayIn(state.profile.timezone, now),
    }),
    updatedAt: now.toISOString(),
  }
  commit({ ...state, habits: state.habits.map((h) => (h.id === id ? habit : h)) })
  return { ok: true, habit }
}

function setArchived(id: string, archivedAt: string | null) {
  const state = current()
  commit({
    ...state,
    habits: state.habits.map((h) =>
      h.id === id ? { ...h, archivedAt, updatedAt: new Date().toISOString() } : h,
    ),
  })
}

export function archiveHabit(id: string) {
  setArchived(id, new Date().toISOString())
}

export function restoreHabit(id: string) {
  setArchived(id, null)
}

export function updateProfile(patch: Partial<Profile>) {
  const state = current()
  commit({ ...state, profile: { ...state.profile, ...patch } })
}

/** Onboarding: save the timezone, create the chosen habits, and mark it done (SPECS §7.2). */
export function finishOnboarding(timezone: string, inputs: HabitInput[]) {
  const state = current()
  const profile: Profile = { timezone, onboardingCompleted: true }
  const now = Date.now()
  // Distinct `createdAt`s keep the "oldest first" tiebreak stable.
  const created = inputs.map((input, i) => buildHabit(input, profile, new Date(now + i)))
  commit({ ...state, profile, habits: [...state.habits, ...created] })
}
