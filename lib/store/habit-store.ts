import { useMemo, useSyncExternalStore } from 'react'

import { addCompletions, toCompletion, toHabit, toProfile } from '@/lib/habits/rows'
import { normalizeDays, todayIn, validateHabitInput, type HabitInputError } from '@/lib/habits/schedule'
import type { Completion, Habit, HabitInput, HabitsState, ISODate, Locale, Profile } from '@/lib/habits/types'
import { setLocale } from '@/lib/i18n/locale'
import { createClient } from '@/lib/supabase/client'
import type { Tables } from '@/lib/supabase/database.types'

/**
 * The signed-in user's data: a module-level external store over Supabase, read through
 * `useSyncExternalStore`.
 *   • the server snapshot is `loading`, so prerendering never touches the session,
 *     the clock or the browser timezone (required by `cacheComponents`);
 *   • the first subscriber starts the load, and it refetches when the window regains
 *     focus. That is the whole cross-session synchronisation (SPECS §7.3). Completions
 *     never change, so a refetch only asks for the newer ones;
 *   • signing in, out or as someone else is a full page load, which drops this state.
 *
 * Row Level Security decides which rows come back. Completions are written only by
 * the `complete_habit` database function, whose clock decides what "today" is (§7.4).
 */

export type HabitsView = { status: 'loading' } | { status: 'error' } | ({ status: 'ready' } & HabitsState)
export type ReadyHabits = Extract<HabitsView, { status: 'ready' }>

const LOADING: HabitsView = { status: 'loading' }
/** The Data API returns at most this many rows a request, and years of history is more. */
const PAGE_SIZE = 1000
const COMPLETION_COLUMNS = 'id, habit_id, occurrence_date, completed_at, timezone_at_completion'
/** How far behind the newest known completion a refetch looks, for writes that committed late. */
const OVERLAP_MS = 5 * 60_000

const listeners = new Set<() => void>()
let view: HabitsView = LOADING
/** The user the state belongs to. */
let userId: string | null = null
/** Bumped by every write, so a fetch that started before one is thrown away. */
let version = 0
let inFlight: Promise<void> | null = null
let started = false
let signingOut = false
/** Server time minus browser time, so a wrong clock doesn't change what "today" is. */
let clockOffset = 0

function show(next: HabitsView) {
  view = next
  for (const listener of listeners) listener()
}

function commit(state: HabitsState) {
  // The profile holds the language and localStorage mirrors it (SPECS §7.11). Only a change is
  // applied, so this never undoes a language picked in another tab and not yet fetched here.
  const previous = view.status === 'ready' ? view.profile.locale : null
  if (state.profile.locale !== previous) setLocale(state.profile.locale)
  show({ ...state, status: 'ready' })
}

/** Folds a finished write into what is on screen. */
function apply(update: (state: HabitsState) => HabitsState) {
  version++
  if (view.status === 'ready') commit(update(view))
}

function upsert<T extends { id: string }>(items: T[], item: T): T[] {
  return items.some((x) => x.id === item.id) ? items.map((x) => (x.id === item.id ? item : x)) : [...items, item]
}

// ── Loading ────────────────────────────────────────────────────────────────

async function fetchCompletions(uid: string, known: Completion[]): Promise<Completion[]> {
  const latest = known.reduce((max, c) => (c.completedAt > max ? c.completedAt : max), '')
  const since = latest ? new Date(Date.parse(latest) - OVERLAP_MS).toISOString() : null

  async function page(from: number, size: number, count?: 'exact') {
    let query = createClient().from('habit_completions').select(COMPLETION_COLUMNS, { count }).eq('user_id', uid)
    if (since) query = query.gte('completed_at', since)
    const result = await query.order('completed_at').order('id').range(from, from + size - 1)
    if (result.error) throw result.error
    return { rows: result.data, total: result.count ?? 0 }
  }

  const first = await page(0, PAGE_SIZE, 'exact')
  // The other pages are requested together. The first one's length is the real page size,
  // as a project can be set to return fewer rows than asked for.
  const size = first.rows.length
  const others: ReturnType<typeof page>[] = []
  for (let from = size; size > 0 && from < first.total; from += size) others.push(page(from, size))
  const rows = [first, ...(await Promise.all(others))].flatMap((result) => result.rows)
  return addCompletions(known, rows.map(toCompletion))
}

async function measureClock(): Promise<void> {
  const sent = Date.now()
  const { data, error } = await createClient().rpc('server_now')
  // Keep the last measurement if this one fails. The midpoint cancels out the latency.
  if (!error) clockOffset = Date.parse(data) - (sent + Date.now()) / 2
}

async function fetchState(uid: string): Promise<HabitsState> {
  const supabase = createClient()
  const known = view.status === 'ready' ? view.completions : []
  const [profile, habits, completions] = await Promise.all([
    supabase.from('profiles').select('locale, timezone, onboarding_completed').eq('user_id', uid).single(),
    supabase.from('user_habits').select('*').eq('user_id', uid).order('created_at').order('id'),
    fetchCompletions(uid, known),
    measureClock(),
  ])
  if (profile.error) throw profile.error
  if (habits.error) throw habits.error
  return { profile: toProfile(profile.data), habits: habits.data.map(toHabit), completions }
}

/** A full page load: it also drops every page Next keeps mounted. */
function leave() {
  window.location.replace('/auth/sign-in')
}

async function load() {
  try {
    const { data, error } = await createClient().auth.getSession()
    // An error here is usually the network failing a token refresh, not a sign-out.
    if (error) throw error
    if (!data.session) return leave()
    const uid = data.session.user.id
    // Someone else signed in from another tab.
    if (userId && userId !== uid) return window.location.reload()
    userId = uid

    let state: HabitsState
    let startedAt: number
    do {
      startedAt = version
      state = await fetchState(uid)
    } while (startedAt !== version)
    commit(state)
  } catch (error) {
    console.error('Loading habits failed', error)
    // A failed refetch keeps what is on screen; only a first load has nothing to show.
    if (view.status !== 'ready') show({ status: 'error' })
  }
}

/** Fetches, unless a fetch is already under way. */
export function refresh(): Promise<void> {
  inFlight ??= load().finally(() => {
    inFlight = null
  })
  return inFlight
}

/** Fetches again, discarding whatever is already on its way. */
function reload(): Promise<void> {
  version++
  return refresh()
}

/** After a failed first load. */
export function retryLoad(): Promise<void> {
  show(LOADING)
  return reload()
}

function start() {
  if (started) return
  started = true
  createClient().auth.onAuthStateChange((event, session) => {
    // Our own sign out leaves once its request is done. Leaving now could cancel it.
    if (event === 'SIGNED_OUT') {
      if (!signingOut) leave()
    } else if (session && userId && session.user.id !== userId) window.location.reload()
  })
  window.addEventListener('focus', () => void refresh())
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void refresh()
  })
  void refresh()
}

// ── Reads ──────────────────────────────────────────────────────────────────

function subscribe(onChange: () => void) {
  listeners.add(onChange)
  start()
  return () => {
    listeners.delete(onChange)
  }
}

/** What is on screen now. */
export function getHabitsView(): HabitsView {
  return view
}

export function useHabits(): HabitsView {
  return useSyncExternalStore(subscribe, getHabitsView, () => LOADING)
}

function subscribeClock(onChange: () => void) {
  // "Today" can change while the page stays open: re-read on focus, tab
  // visibility and a slow tick.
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

/** The user's current local date: their timezone, the server's clock. For display only. */
export function getToday(): ISODate | null {
  return view.status === 'ready' ? todayIn(view.profile.timezone, new Date(Date.now() + clockOffset)) : null
}

/** `getToday`, kept current. Null until the profile has loaded. */
export function useToday(): ISODate | null {
  return useSyncExternalStore(subscribeClock, getToday, () => null)
}

export type AppData = ReadyHabits & { today: ISODate }

/** Everything a screen needs, or null while it isn't available (server render, loading, failed). */
export function useAppData(): AppData | null {
  const data = useHabits()
  const today = useToday()
  return useMemo(
    () => (data.status === 'ready' && today !== null ? { ...data, today } : null),
    [data, today],
  )
}

// ── Actions ────────────────────────────────────────────────────────────────

export async function signOut(): Promise<void> {
  signingOut = true
  // `local`: this browser only. The stored session is dropped even if the server can't be reached.
  await createClient().auth.signOut({ scope: 'local' })
  leave()
}

const COMPLETE_ERRORS = ['not_found', 'archived', 'not_scheduled', 'before_start'] as const

export type CompleteError = (typeof COMPLETE_ERRORS)[number] | 'failed'
export type CompleteResult =
  | { ok: true; completion: Completion }
  | { ok: false; error: CompleteError }

/** Calls `complete_habit` (SPECS §7.4). Completing twice is a success, not an error. */
export async function completeHabit(habitId: string): Promise<CompleteResult> {
  const { data, error } = await createClient().rpc('complete_habit', { habit_id: habitId })
  if (error) {
    const code = COMPLETE_ERRORS.find((c) => c === error.message) ?? 'failed'
    // The list on screen is out of date: the habit was archived or rescheduled elsewhere (§14).
    if (code === 'not_found' || code === 'archived' || code === 'not_scheduled') void reload()
    return { ok: false, error: code }
  }
  const completion = toCompletion(data)
  apply((state) => ({ ...state, completions: addCompletions(state.completions, [completion]) }))
  // Dated differently from this screen (midnight just passed, or the clock jumped): resync.
  if (completion.occurrenceDate !== getToday()) void reload()
  return { ok: true, completion }
}

export type HabitResult =
  | { ok: true; habit: Habit }
  | { ok: false; error: HabitInputError | 'failed' }

/** The columns a client may write. The database trigger owns the rest. */
function toColumns(input: HabitInput) {
  return {
    title: input.title.trim(),
    days_of_week: normalizeDays(input.daysOfWeek),
    reminder_time: input.reminderTime,
  }
}

function saved(row: Tables<'user_habits'>): HabitResult {
  const habit = toHabit(row)
  apply((state) => ({ ...state, habits: upsert(state.habits, habit) }))
  return { ok: true, habit }
}

export async function createHabit(input: HabitInput): Promise<HabitResult> {
  const invalid = validateHabitInput(input)
  if (invalid) return { ok: false, error: invalid }
  if (!userId) return { ok: false, error: 'failed' }
  const { data, error } = await createClient()
    .from('user_habits')
    .insert({ ...toColumns(input), user_id: userId, preset_slug: input.presetSlug })
    .select()
    .single()
  return error ? { ok: false, error: 'failed' } : saved(data)
}

export async function updateHabit(id: string, input: HabitInput): Promise<HabitResult> {
  const invalid = validateHabitInput(input)
  if (invalid) return { ok: false, error: invalid }
  // The trigger records the old weekdays in `earlier_schedules`, so earned streaks don't move.
  const { data, error } = await createClient()
    .from('user_habits')
    .update(toColumns(input))
    .eq('id', id)
    .select()
    .single()
  return error ? { ok: false, error: 'failed' } : saved(data)
}

async function setArchived(id: string, archivedAt: string | null): Promise<boolean> {
  const { data, error } = await createClient()
    .from('user_habits')
    .update({ archived_at: archivedAt })
    .eq('id', id)
    .select()
    .single()
  return error ? false : saved(data).ok
}

/** The trigger replaces this time with the server's clock. */
export function archiveHabit(id: string): Promise<boolean> {
  return setArchived(id, new Date().toISOString())
}

export function restoreHabit(id: string): Promise<boolean> {
  return setArchived(id, null)
}

export async function updateProfile(patch: { timezone?: string; locale?: Locale }): Promise<boolean> {
  if (view.status !== 'ready' || !userId) return false
  const before = view.profile
  const change = (next: Partial<Profile>) =>
    apply((state) => ({ ...state, profile: { ...state.profile, ...next } }))

  change(patch) // Straight away, so the control doesn't jump back while saving.
  const { error } = await createClient().from('profiles').update(patch).eq('user_id', userId)
  if (!error) {
    change(patch)
    return true
  }
  change({
    ...(patch.timezone !== undefined && { timezone: before.timezone }),
    ...(patch.locale !== undefined && { locale: before.locale }),
  })
  return false
}

/**
 * Onboarding (SPECS §7.2): one database call that saves the settings, creates the chosen
 * habits and marks it done, or does none of that. Repeating it adds nothing.
 */
export async function finishOnboarding(
  timezone: string,
  locale: Locale,
  inputs: HabitInput[],
): Promise<boolean> {
  const { error } = await createClient().rpc('finish_onboarding', {
    p_timezone: timezone,
    p_locale: locale,
    p_habits: inputs.map((input) => {
      const { title, days_of_week } = toColumns(input)
      return { title, days_of_week, preset_slug: input.presetSlug }
    }),
  })
  if (error) return false
  await reload()
  // It is saved, so move on even if that fetch failed. The habits arrive with the next one.
  apply((state) => ({ ...state, profile: { ...state.profile, onboardingCompleted: true } }))
  return true
}
