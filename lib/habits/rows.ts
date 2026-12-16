// Database rows → the app's types. Only type imports, so `node --test` can run it.

import type { Json, Tables } from '@/lib/supabase/database.types'

import type { Completion, EarlierSchedule, Habit, Profile, Weekday } from './types'

/**
 * A zone the browser can't format would crash every screen, and the database accepts such
 * names (`posix/Asia/Riyadh`). Show those in UTC; Settings can then replace them.
 */
function usableTimezone(timeZone: string): string {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone })
    return timeZone
  } catch {
    return 'UTC'
  }
}

/** Postgres `time` arrives as `HH:MM:SS`; the app works in `HH:mm`. */
function toReminderTime(time: string | null): string | null {
  return time === null ? null : time.slice(0, 5)
}

/** One fixed-width UTC format, so timestamps also sort correctly as strings. */
function toTimestamp(value: string): string {
  return new Date(value).toISOString()
}

/** The `earlier_schedules` JSON written by the database trigger. Anything malformed is skipped. */
function toEarlierSchedules(json: Json): EarlierSchedule[] {
  if (!Array.isArray(json)) return []
  return json.flatMap((entry) => {
    if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) return []
    const { until, daysOfWeek } = entry
    if (typeof until !== 'string' || !Array.isArray(daysOfWeek)) return []
    return [{ until, daysOfWeek: daysOfWeek.filter((d): d is number => typeof d === 'number') }]
  })
}

export function toHabit(row: Tables<'user_habits'>): Habit {
  return {
    id: row.id,
    presetSlug: row.preset_slug,
    title: row.title,
    daysOfWeek: row.days_of_week as Weekday[],
    earlierSchedules: toEarlierSchedules(row.earlier_schedules),
    reminderTime: toReminderTime(row.reminder_time),
    startDate: row.start_date,
    createdAt: toTimestamp(row.created_at),
    updatedAt: toTimestamp(row.updated_at),
    archivedAt: row.archived_at === null ? null : toTimestamp(row.archived_at),
  }
}

export function toCompletion(row: Omit<Tables<'habit_completions'>, 'user_id'>): Completion {
  return {
    id: row.id,
    habitId: row.habit_id,
    occurrenceDate: row.occurrence_date,
    completedAt: toTimestamp(row.completed_at),
    timezoneAtCompletion: row.timezone_at_completion,
  }
}

export function toProfile(
  row: Pick<Tables<'profiles'>, 'locale' | 'timezone' | 'onboarding_completed'>,
): Profile {
  return {
    locale: row.locale === 'ar' ? 'ar' : 'en',
    timezone: usableTimezone(row.timezone),
    onboardingCompleted: row.onboarding_completed,
  }
}

/**
 * `fresh` folded into `known`. Completions never change, so a known id needs no update.
 * Returns `known` itself when there is nothing new, so memoised results stay valid.
 */
export function addCompletions(known: Completion[], fresh: Completion[]): Completion[] {
  const ids = new Set(known.map((c) => c.id))
  const added = fresh.filter((c) => !ids.has(c.id))
  return added.length === 0 ? known : [...known, ...added]
}
