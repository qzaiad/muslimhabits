import {
  completionRate30,
  currentStreak,
  longestStreak,
  todayIn,
  type CompletionRate,
  type Span,
} from './schedule'
import type { Completion, Habit, ISODate } from './types'

const NONE: ReadonlySet<ISODate> = new Set()

/** Completed dates per habit id. Build once per render, then look habits up in it. */
export function indexCompletions(completions: readonly Completion[]): Map<string, Set<ISODate>> {
  const byHabit = new Map<string, Set<ISODate>>()
  for (const c of completions) {
    let dates = byHabit.get(c.habitId)
    if (!dates) byHabit.set(c.habitId, (dates = new Set()))
    dates.add(c.occurrenceDate)
  }
  return byHabit
}

export function spanOf(habit: Habit, timeZone: string): Span {
  return {
    daysOfWeek: habit.daysOfWeek,
    earlierSchedules: habit.earlierSchedules,
    startDate: habit.startDate,
    archivedOn: habit.archivedAt ? todayIn(timeZone, new Date(habit.archivedAt)) : null,
  }
}

// Screens that show one number ask for just that one: the longest streak walks the whole
// history, which is years of days (SPECS §13).

export function streakFor(
  habit: Habit,
  byHabit: Map<string, Set<ISODate>>,
  today: ISODate,
  timeZone: string,
): number {
  return currentStreak(spanOf(habit, timeZone), byHabit.get(habit.id) ?? NONE, today)
}

export function rateFor(
  habit: Habit,
  byHabit: Map<string, Set<ISODate>>,
  today: ISODate,
  timeZone: string,
): CompletionRate {
  return completionRate30(spanOf(habit, timeZone), byHabit.get(habit.id) ?? NONE, today)
}

export type HabitStats = { current: number; longest: number; rate: CompletionRate }

export function habitStats(
  habit: Habit,
  byHabit: Map<string, Set<ISODate>>,
  today: ISODate,
  timeZone: string,
): HabitStats {
  const span = spanOf(habit, timeZone)
  const done = byHabit.get(habit.id) ?? NONE
  return {
    current: currentStreak(span, done, today),
    longest: longestStreak(span, done, today),
    rate: completionRate30(span, done, today),
  }
}
