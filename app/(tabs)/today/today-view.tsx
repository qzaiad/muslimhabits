'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'

import { HabitCard } from '@/components/habit-card'
import { PlusIcon } from '@/components/icons'
import { buttonClass, PageHeader, PageSkeleton, ProgressBar } from '@/components/ui'
import { habitStats, indexCompletions } from '@/lib/habits/derive'
import { compareForToday, isScheduledOn } from '@/lib/habits/schedule'
import { useI18n } from '@/lib/i18n'
import { useAppData, type AppData, type CompleteError } from '@/lib/store/habit-store'

export function TodayView() {
  const data = useAppData()
  return data ? <TodayContent data={data} /> : <PageSkeleton />
}

function TodayContent({ data }: { data: AppData }) {
  const { habits, completions, profile, today } = data
  const { t, fmt } = useI18n()
  const [error, setError] = useState<CompleteError | null>(null)

  const byHabit = useMemo(() => indexCompletions(completions), [completions])

  const hasActive = habits.some((h) => !h.archivedAt)
  // Due today: active, already started, and scheduled on today's weekday.
  const due = useMemo(
    () =>
      habits
        .filter((h) => !h.archivedAt && today >= h.startDate && isScheduledOn(h, today))
        .sort(compareForToday),
    [habits, today],
  )

  const completionToday = useMemo(
    () => new Map(completions.filter((c) => c.occurrenceDate === today).map((c) => [c.habitId, c])),
    [completions, today],
  )
  const doneCount = due.filter((h) => completionToday.has(h.id)).length

  return (
    <>
      <PageHeader
        title={t('today.title')}
        subtitle={fmt.date(today)}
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
        </section>
      )}

      {error && (
        <p role="alert" className="mb-3 text-sm text-danger">
          {t(`today.error.${error}`)}
        </p>
      )}

      {due.length > 0 ? (
        <ul className="space-y-3">
          {due.map((habit) => (
            <HabitCard
              key={habit.id}
              habit={habit}
              streak={habitStats(habit, byHabit, today, profile.timezone).current}
              completion={completionToday.get(habit.id)}
              timeZone={profile.timezone}
              onError={setError}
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
