'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'

import { ConfirmDialog } from '@/components/confirm-dialog'
import { ChevronDownIcon, PlusIcon } from '@/components/icons'
import { ActiveHabitRow, ArchivedHabitRow } from '@/components/habit-row'
import { PageHeader, PageSkeleton, buttonClass } from '@/components/ui'
import { indexCompletions, rateFor, spanOf } from '@/lib/habits/derive'
import type { Habit } from '@/lib/habits/types'
import { useI18n } from '@/lib/i18n'
import { useNotice } from '@/lib/route-state'
import { archiveHabit, restoreHabit, useAppData, type AppData } from '@/lib/store/habit-store'

export function HabitsView() {
  const data = useAppData()
  return data ? <HabitsContent data={data} /> : <PageSkeleton />
}

function HabitsContent({ data }: { data: AppData }) {
  const { habits, completions, profile, today } = data
  const { t } = useI18n()
  const [pendingArchive, setPendingArchive] = useState<Habit | null>(null)
  const [failed, setFailed] = useNotice<boolean>()

  const byHabit = useMemo(() => indexCompletions(completions), [completions])
  const active = useMemo(
    () => habits.filter((h) => !h.archivedAt).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [habits],
  )
  const rates = useMemo(
    () => new Map(active.map((h) => [h.id, rateFor(h, byHabit, today, profile.timezone)])),
    [active, byHabit, today, profile.timezone],
  )
  const archived = useMemo(
    () => habits.filter((h) => h.archivedAt).sort((a, b) => (b.archivedAt ?? '').localeCompare(a.archivedAt ?? '')),
    [habits],
  )

  async function confirmArchive() {
    const habit = pendingArchive
    setPendingArchive(null)
    if (habit) setFailed(!(await archiveHabit(habit.id)))
  }

  async function restore(habit: Habit) {
    setFailed(!(await restoreHabit(habit.id)))
  }

  return (
    <>
      <PageHeader
        title={t('habits.title')}
        action={
          <Link href="/habits/new" className={buttonClass({ size: 'sm' })}>
            <PlusIcon className="size-4" />
            {t('habits.add')}
          </Link>
        }
      />

      {failed && (
        <p role="alert" className="mb-3 text-sm text-danger">
          {t('error.save')}
        </p>
      )}

      {active.length > 0 ? (
        <ul className="space-y-3">
          {active.map((habit) => (
            <ActiveHabitRow
              key={habit.id}
              habit={habit}
              rate={rates.get(habit.id)!}
              onArchive={setPendingArchive}
            />
          ))}
        </ul>
      ) : (
        <p className="rounded-lg border border-dashed border-border p-8 text-center text-muted">
          {t('habits.empty')}
        </p>
      )}

      {archived.length > 0 && (
        // Collapsed by default (SPECS §7.8).
        <details className="group mt-8">
          <summary className="flex cursor-pointer list-none items-center gap-2 py-2 font-medium text-muted marker:hidden">
            <ChevronDownIcon className="size-5 transition-transform group-open:rotate-180" />
            {t('habits.archivedHeading', { count: archived.length })}
          </summary>
          <ul className="mt-3 space-y-3">
            {archived.map((habit) => (
              <ArchivedHabitRow
                key={habit.id}
                habit={habit}
                archivedOn={spanOf(habit, profile.timezone).archivedOn ?? today}
                onRestore={restore}
              />
            ))}
          </ul>
        </details>
      )}

      <ConfirmDialog
        open={pendingArchive !== null}
        title={t('habits.archiveTitle')}
        detail={pendingArchive?.title}
        body={t('habits.archiveBody')}
        confirmLabel={t('common.archive')}
        cancelLabel={t('common.cancel')}
        onConfirm={confirmArchive}
        onCancel={() => setPendingArchive(null)}
      />
    </>
  )
}
