// Pure schedule and statistics logic (SPECS §6.3, §7.10, §13).
//
// This module deliberately has NO imports: `node --test` runs it directly, and
// every screen shares it instead of re-deriving schedule math. Dates are
// "local dates" as `YYYY-MM-DD` strings; weekdays use 0 = Sunday … 6 = Saturday
// (the same convention as JS `getDay()` and Postgres `extract(dow)`).
//
// Nothing here reads the clock. Callers pass `today` / `now` in.

export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6
export type Locale = 'en' | 'ar'
export type ISODate = string

export const EVERY_DAY: readonly Weekday[] = [0, 1, 2, 3, 4, 5, 6]
export const TITLE_MAX = 80

/** What the streak and rate math needs to know about a habit. */
export type Span = {
  daysOfWeek: readonly number[]
  startDate: ISODate
  /** Local date the habit was archived on; null while active. */
  archivedOn?: ISODate | null
}

// ── Dates ──────────────────────────────────────────────────────────────────

const DAY_MS = 86_400_000

function toMs(date: ISODate): number {
  const [y, m, d] = date.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}

function fromMs(ms: number): ISODate {
  return new Date(ms).toISOString().slice(0, 10)
}

export function addDays(date: ISODate, days: number): ISODate {
  return fromMs(toMs(date) + days * DAY_MS)
}

export function weekdayOf(date: ISODate): Weekday {
  return new Date(toMs(date)).getUTCDay() as Weekday
}

/** The calendar date it is right now in `timeZone`. The server and browser clocks never decide this. */
export function todayIn(timeZone: string, now: Date): ISODate {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

// ── Weekday sets (locale-dependent, §6.3) ──────────────────────────────────

/** Weekdays: Mon–Fri in `en`, Sun–Thu in `ar`. Sorted ascending. */
export function weekdaysFor(locale: Locale): Weekday[] {
  return locale === 'ar' ? [0, 1, 2, 3, 4] : [1, 2, 3, 4, 5]
}

/** Weekend: Sat–Sun in `en`, Fri–Sat in `ar`. Sorted ascending. */
export function weekendFor(locale: Locale): Weekday[] {
  return locale === 'ar' ? [5, 6] : [0, 6]
}

/** The order the seven weekday buttons appear in: Sunday-first in `en`, Saturday-first in `ar`. */
export function weekOrder(locale: Locale): Weekday[] {
  return locale === 'ar' ? [6, 0, 1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5, 6]
}

export function normalizeDays(days: readonly number[]): Weekday[] {
  return [...new Set(days)].sort((a, b) => a - b) as Weekday[]
}

export function sameDays(a: readonly number[], b: readonly number[]): boolean {
  const x = normalizeDays(a)
  const y = normalizeDays(b)
  return x.length === y.length && x.every((d, i) => d === y[i])
}

export type ScheduleKind = 'everyDay' | 'weekdays' | 'weekend' | 'custom'

/** Which of the four interface options (§6.3) a set of days corresponds to. */
export function scheduleKind(days: readonly number[], locale: Locale): ScheduleKind {
  if (sameDays(days, EVERY_DAY)) return 'everyDay'
  if (sameDays(days, weekdaysFor(locale))) return 'weekdays'
  if (sameDays(days, weekendFor(locale))) return 'weekend'
  return 'custom'
}

export function daysForKind(kind: Exclude<ScheduleKind, 'custom'>, locale: Locale): Weekday[] {
  if (kind === 'everyDay') return [...EVERY_DAY]
  return kind === 'weekdays' ? weekdaysFor(locale) : weekendFor(locale)
}

// ── Occurrences ────────────────────────────────────────────────────────────

export function isScheduledOn(habit: Pick<Span, 'daysOfWeek'>, date: ISODate): boolean {
  return habit.daysOfWeek.includes(weekdayOf(date))
}

/** The last date that counts for a habit: its archive date, otherwise today. */
function lastDay(span: Span, today: ISODate): ISODate {
  return span.archivedOn && span.archivedOn < today ? span.archivedOn : today
}

// ── Streaks and completion rate (§7.10) ────────────────────────────────────

/**
 * Consecutive scheduled occurrences completed, counted back from the last day.
 * Unscheduled days are skipped, and the last day itself never breaks a streak
 * while it is incomplete (it hasn't ended yet).
 *
 * Note: there is no schedule history, so the *current* schedule is applied to
 * all of the past. Editing a schedule can therefore shift old streaks (known v1 limit).
 */
export function currentStreak(span: Span, completed: ReadonlySet<ISODate>, today: ISODate): number {
  const end = lastDay(span, today)
  let streak = 0
  for (let d = end; d >= span.startDate; d = addDays(d, -1)) {
    if (!isScheduledOn(span, d)) continue
    if (completed.has(d)) streak++
    else if (d !== end) break
  }
  return streak
}

/** The longest run of consecutive scheduled occurrences completed, from `startDate` to the last day. */
export function longestStreak(span: Span, completed: ReadonlySet<ISODate>, today: ISODate): number {
  const end = lastDay(span, today)
  let run = 0
  let best = 0
  for (let d = span.startDate; d <= end; d = addDays(d, 1)) {
    if (!isScheduledOn(span, d)) continue
    if (completed.has(d)) {
      run++
      if (run > best) best = run
    } else if (d !== end) {
      run = 0
    }
  }
  return Math.max(best, currentStreak(span, completed, today))
}

export type CompletionRate = {
  done: number
  elapsed: number
  /** 0–1, or null when nothing has elapsed (the UI shows "—", never 0%). */
  rate: number | null
}

/** Completed ÷ elapsed scheduled occurrences over today and the 29 days before it. */
export function completionRate30(span: Span, completed: ReadonlySet<ISODate>, today: ISODate): CompletionRate {
  const end = lastDay(span, today)
  const windowStart = addDays(today, -29)
  const from = span.startDate > windowStart ? span.startDate : windowStart
  let done = 0
  let elapsed = 0
  for (let d = from; d <= end; d = addDays(d, 1)) {
    if (!isScheduledOn(span, d)) continue
    const isDone = completed.has(d)
    if (d === end && !isDone) continue // the day isn't over yet
    elapsed++
    if (isDone) done++
  }
  return { done, elapsed, rate: elapsed === 0 ? null : done / elapsed }
}

// ── Ordering (§7.3) ────────────────────────────────────────────────────────

/** Reminder time ascending, habits without one after, then oldest first. */
export function compareForToday(
  a: { reminderTime: string | null; createdAt: string },
  b: { reminderTime: string | null; createdAt: string },
): number {
  if (a.reminderTime !== b.reminderTime) {
    if (a.reminderTime === null) return 1
    if (b.reminderTime === null) return -1
    return a.reminderTime < b.reminderTime ? -1 : 1
  }
  return a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0
}

// ── Validation (mirrors the DB checks in §10.3) ────────────────────────────

export type HabitInputError = 'title' | 'days' | 'reminder'

export function validateHabitInput(input: {
  title: string
  daysOfWeek: readonly number[]
  reminderTime: string | null
}): HabitInputError | null {
  const title = input.title.trim()
  if (title.length < 1 || title.length > TITLE_MAX) return 'title'
  const days = input.daysOfWeek
  if (days.length < 1 || days.length > 7 || days.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) {
    return 'days'
  }
  if (input.reminderTime !== null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(input.reminderTime)) {
    return 'reminder'
  }
  return null
}
