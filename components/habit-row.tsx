'use client'

import Link from 'next/link'

import { ArchiveIcon, ClockIcon, RestoreIcon } from '@/components/icons'
import { Button, ProgressBar, buttonClass } from '@/components/ui'
import type { CompletionRate } from '@/lib/habits/schedule'
import type { Habit, ISODate } from '@/lib/habits/types'
import { useI18n } from '@/lib/i18n'

/** An active habit on the Habits screen: summary, 30-day rate, Edit and Archive. */
export function ActiveHabitRow({
  habit,
  rate,
  onArchive,
}: {
  habit: Habit
  rate: CompletionRate
  onArchive: (habit: Habit) => void
}) {
  const { t, fmt, describeSchedule, describeReminder } = useI18n()

  return (
    <li className="rounded-lg border border-border bg-surface p-4 shadow-card">
      <h2 dir="auto" className="break-words font-medium">
        {habit.title}
      </h2>
      <p className="mt-1 text-sm text-muted">{describeSchedule(habit.daysOfWeek)}</p>
      <p className="mt-0.5 flex items-center gap-1 text-sm text-muted">
        <ClockIcon className="size-4" />
        {describeReminder(habit.reminderTime)}
      </p>

      <div className="mt-3 flex items-center gap-3">
        <ProgressBar value={rate.rate ?? 0} className="flex-1" />
        {/* `—`, never 0%, when nothing has elapsed yet (SPECS §7.10). */}
        <span className="w-12 text-end text-sm font-medium tabular-nums">
          {rate.rate === null ? '—' : fmt.percent(rate.rate)}
        </span>
      </div>
      <p className="mt-1 text-xs text-muted">{t('habits.rate', { days: fmt.number(30) })}</p>

      <div className="mt-3 flex gap-2">
        <Link href={`/habits/${habit.id}/edit`} className={buttonClass({ variant: 'secondary', size: 'sm' })}>
          {t('common.edit')}
        </Link>
        <Button variant="ghost" size="sm" onClick={() => onArchive(habit)}>
          <ArchiveIcon className="size-4" />
          {t('common.archive')}
        </Button>
      </div>
    </li>
  )
}

/** An archived habit: its title, when it was archived, and Restore. */
export function ArchivedHabitRow({
  habit,
  archivedOn,
  onRestore,
}: {
  habit: Habit
  archivedOn: ISODate
  onRestore: (habit: Habit) => void
}) {
  const { t, fmt } = useI18n()

  return (
    <li className="flex items-center gap-3 rounded-lg border border-border bg-surface p-4">
      <div className="min-w-0 flex-1">
        <h3 dir="auto" className="break-words font-medium">
          {habit.title}
        </h3>
        <p className="mt-0.5 text-sm text-muted">{t('habits.archivedOn', { date: fmt.dateShort(archivedOn) })}</p>
      </div>
      <Button variant="secondary" size="sm" onClick={() => onRestore(habit)}>
        <RestoreIcon className="size-4" />
        {t('common.restore')}
      </Button>
    </li>
  )
}
