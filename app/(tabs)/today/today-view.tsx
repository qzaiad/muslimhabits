'use client'

import Link from 'next/link'
import { useMemo } from 'react'

import { HabitCard } from '@/components/habit-card'
import { PlusIcon } from '@/components/icons'
import { buttonClass, PageHeader, PageSkeleton, ProgressBar } from '@/components/ui'
import { indexCompletions, streakFor } from '@/lib/habits/derive'
import { dueOn } from '@/lib/habits/schedule'
import { useI18n } from '@/lib/i18n'
import { useNotice } from '@/lib/route-state'
import { useAppData, type AppData, type CompleteError } from '@/lib/store/habit-store'

export function TodayView() {
  const data = useAppData()
  return data ? <TodayContent data={data} /> : <PageSkeleton />
}

function TodayContent({ data }: { data: AppData }) {
  const { habits, completions, profile, today } = data
  const { t, fmt } = useI18n()
  const [error, setError] = useNotice<{ habitId: string; code: CompleteError }>()

  const byHabit = useMemo(() => indexCompletions(completions), [completions])

  const hasActive = habits.some((h) => !h.archivedAt)
  const due = useMemo(() => dueOn(habits, today), [habits, today])
  const streaks = useMemo(
    () => new Map(due.map((h) => [h.id, streakFor(h, byHabit, today, profile.timezone)])),
    [due, byHabit, today, profile.timezone],
  )

  const completionToday = useMemo(
    () => new Map(completions.filter((c) => c.occurrenceDate === today).map((c) => [c.habitId, c])),
    [completions, today],
  )
  const doneCount = due.filter((h) => completionToday.has(h.id)).length
  // A refetch can show that the habit was done after all, which makes the message wrong.
  const errorCode = error && !completionToday.has(error.habitId) ? error.code : null

  return (
    <>
      <PageHeader
        title={t('today.title')}
        subtitle={
          <>
            <p>{fmt.date(today)}</p>
            <p className="text-sm">{fmt.hijri(today)}</p>
          </>
        }
        action={
          <Link href="/habits/new" className={buttonClass({ size: 'sm' })}>
            <PlusIcon className="size-4" />
            {t('today.addHabit')}
          </Link>
        }
      />

      {due.length > 0 && (
        <section className="mb-5 rounded-lg border border-border bg-surface p-4 shadow-card">
          <p className="mb-2 font-medium">
            {t('today.progress', { done: fmt.number(doneCount), due: fmt.number(due.length) })}
          </p>
          <ProgressBar value={doneCount / due.length} />
          {doneCount === due.length && <p className="mt-2 text-sm text-muted">{t('today.allDone')}</p>}
        </section>
      )}

      {errorCode && (
        <p role="alert" className="mb-3 text-sm text-danger">
          {t(`today.error.${errorCode}`)}
        </p>
      )}

      {due.length > 0 ? (
        <ul className="space-y-3">
          {due.map((habit) => (
            <HabitCard
              key={habit.id}
              habit={habit}
              streak={streaks.get(habit.id) ?? 0}
              completion={completionToday.get(habit.id)}
              timeZone={profile.timezone}
              onError={(code) => setError(code && { habitId: habit.id, code })}
            />
          ))}
        </ul>
      ) : (
        <section className="rounded-lg border border-dashed border-border p-8 text-center">
          <p className="text-muted">{hasActive ? t('today.emptyNoneToday') : t('today.emptyNoHabits')}</p>
          <Link href="/habits/new" className={`${buttonClass()} mt-4`}>
            <PlusIcon className="size-5" />
            {t('today.addHabit')}
          </Link>
        </section>
      )}
    </>
  )
}
