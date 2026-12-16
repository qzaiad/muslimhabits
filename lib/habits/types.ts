import type { EarlierSchedule, ISODate, Locale, Weekday } from './schedule'

export type { EarlierSchedule, ISODate, Locale, Weekday }

/** A user-owned habit (SPECS §10.3, camelCased). */
export type Habit = {
  id: string
  /** Provenance only — never affects rendering (§10.3). */
  presetSlug: string | null
  /** Stored, never resolved: shown exactly as saved in both locales (§7.6). */
  title: string
  /** The schedule in force now. */
  daysOfWeek: Weekday[]
  /**
   * What the schedule was before each edit, oldest first (see `withScheduleChange`). Keeps old
   * streaks and rates stable when the weekdays change. Empty if they never did.
   */
  earlierSchedules: EarlierSchedule[]
  /** `HH:mm`, or null when there is no reminder. */
  reminderTime: string | null
  /** Local date the habit was created on. Written once, never recomputed. */
  startDate: ISODate
  createdAt: string
  updatedAt: string
  /** Null while active. */
  archivedAt: string | null
}

/** The editable part of a habit. */
export type HabitInput = {
  presetSlug: string | null
  title: string
  daysOfWeek: Weekday[]
  reminderTime: string | null
}

/** An immutable record that a habit was done on a local date (§10.4). */
export type Completion = {
  id: string
  habitId: string
  occurrenceDate: ISODate
  completedAt: string
  timezoneAtCompletion: string
}

export type Profile = {
  /** The saved language. `localStorage` mirrors it for screens shown before it can be read (§7.11). */
  locale: Locale
  timezone: string
  onboardingCompleted: boolean
}

export type HabitsState = {
  profile: Profile
  habits: Habit[]
  completions: Completion[]
}
