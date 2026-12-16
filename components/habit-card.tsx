'use client'

import { useState } from 'react'

import { CheckIcon, ClockIcon, FlameIcon } from '@/components/icons'
import { Button } from '@/components/ui'
import type { Completion, Habit } from '@/lib/habits/types'
import { useI18n } from '@/lib/i18n'
import { completeHabit, type CompleteError } from '@/lib/store/habit-store'

/**
 * One due habit on Today. Completion is permanent, so there is a "Mark done"
 * button — never a checkbox, which would imply it can be unticked (SPECS §7.3).
 */
export function HabitCard({
  habit,
  streak,
  completion,
  timeZone,
  onError,
}: {
  habit: Habit
  streak: number
  completion: Completion | undefined
  timeZone: string
  /** Reported to the list, because this card may be gone after the refetch an error causes. */
  onError: (error: CompleteError | null) => void
}) {
  const { t, fmt } = useI18n()
  const [pending, setPending] = useState(false)
  const done = completion !== undefined

  async function markDone() {
    setPending(true)
    onError(null)
    const result = await completeHabit(habit.id)
    setPending(false)
    if (!result.ok) onError(result.error)
  }

  return (
    <li
      className={`rounded-lg border p-4 shadow-card transition-colors ${
        done ? 'border-primary/30 bg-primary-soft' : 'border-border bg-surface'
      }`}
    >
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          {/* Titles are stored strings (SPECS §7.6): shown as saved, whatever the UI language. */}
          <h2 dir="auto" className={`break-words font-medium ${done ? 'text-primary-soft-fg' : ''}`}>
            {habit.title}
          </h2>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
            {habit.reminderTime && (
              <span className="inline-flex items-center gap-1">
                <ClockIcon className="size-4" />
                {fmt.clock(habit.reminderTime)}
              </span>
            )}
            <span
              title={t('today.streakLabel', { count: fmt.number(streak) })}
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${
                streak > 0 ? 'bg-accent-soft text-accent-fg' : 'bg-surface-2'
              }`}
            >
              <FlameIcon className="size-4" />
              {t('today.streak', { count: fmt.number(streak) })}
            </span>
          </div>
        </div>

        {done ? (
          <p className="flex shrink-0 items-center gap-1.5 text-sm font-medium text-primary-soft-fg">
            <CheckIcon className="size-5" />
            {t('today.doneAt', { time: fmt.timeOf(completion.completedAt, timeZone) })}
          </p>
        ) : (
          <Button onClick={markDone} disabled={pending} className="shrink-0">
            {t('today.markDone')}
          </Button>
        )}
      </div>
    </li>
  )
}
