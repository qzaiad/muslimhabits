'use client'

import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { Suspense, useState } from 'react'

import { ConfirmDialog } from '@/components/confirm-dialog'
import { ArchiveIcon, ChevronStartIcon, RestoreIcon } from '@/components/icons'
import { HabitForm } from '@/components/habit-form'
import { Button, PageHeader, PageSkeleton } from '@/components/ui'
import type { Habit, HabitInput } from '@/lib/habits/types'
import { useI18n } from '@/lib/i18n'
import { useNotice, useOnScreen } from '@/lib/route-state'
import { archiveHabit, restoreHabit, updateHabit, useAppData, type AppData } from '@/lib/store/habit-store'

export function EditHabitView() {
  // `useParams` suspends on a route whose param isn't known at build time, so it needs a boundary.
  return (
    <Suspense fallback={<PageSkeleton />}>
      <EditHabitRoute />
    </Suspense>
  )
}

function EditHabitRoute() {
  const { id } = useParams<{ id: string }>()
  const data = useAppData()
  return data ? <EditHabitContent data={data} id={id} /> : <PageSkeleton />
}

function BackToHabits() {
  const { t } = useI18n()
  return (
    <Link href="/habits" className="mb-4 inline-flex min-h-9 items-center gap-1 text-muted hover:text-fg">
      <ChevronStartIcon className="size-5" />
      {t('edit.backToHabits')}
    </Link>
  )
}

function EditHabitContent({ data, id }: { data: AppData; id: string }) {
  const { t } = useI18n()
  const habit = data.habits.find((h) => h.id === id)

  if (!habit) {
    return (
      <>
        <BackToHabits />
        <PageHeader title={t('edit.title')} />
        <p className="rounded-lg border border-dashed border-border p-8 text-center text-muted">
          {t('edit.notFound')}
        </p>
      </>
    )
  }

  return <EditHabitForm key={habit.id} habit={habit} />
}

function EditHabitForm({ habit }: { habit: Habit }) {
  const { t } = useI18n()
  const router = useRouter()
  const [confirmArchive, setConfirmArchive] = useState(false)
  const [failed, setFailed] = useNotice<boolean>()
  const onScreen = useOnScreen()
  const archived = habit.archivedAt !== null

  const initial: HabitInput = {
    presetSlug: habit.presetSlug,
    title: habit.title,
    daysOfWeek: habit.daysOfWeek,
    reminderTime: habit.reminderTime,
  }

  /** After a slow save the user may have moved on; don't pull them back. */
  function backToList() {
    if (onScreen.current) router.push('/habits')
  }

  async function save(input: HabitInput) {
    const result = await updateHabit(habit.id, input)
    if (result.ok) backToList()
    return result.ok
  }

  async function archive() {
    setConfirmArchive(false)
    const archivedNow = await archiveHabit(habit.id)
    setFailed(!archivedNow)
    if (archivedNow) backToList()
  }

  async function restore() {
    setFailed(!(await restoreHabit(habit.id)))
  }

  return (
    <>
      <BackToHabits />
      <PageHeader title={t('edit.title')} />
      {archived && (
        <p className="mb-5 rounded-md bg-surface-2 px-4 py-3 text-sm text-muted">{t('edit.archivedNote')}</p>
      )}
      {failed && (
        <p role="alert" className="mb-5 text-sm text-danger">
          {t('error.save')}
        </p>
      )}

      <HabitForm
        discardOnLeave
        initial={initial}
        submitLabel={t('form.saveChanges')}
        onSubmit={save}
        onCancel={() => router.push('/habits')}
        extraActions={
          archived ? (
            <Button variant="ghost" onClick={restore}>
              <RestoreIcon className="size-5" />
              {t('common.restore')}
            </Button>
          ) : (
            <Button variant="ghost" onClick={() => setConfirmArchive(true)}>
              <ArchiveIcon className="size-5" />
              {t('common.archive')}
            </Button>
          )
        }
      />

      <ConfirmDialog
        open={confirmArchive}
        title={t('habits.archiveTitle')}
        detail={habit.title}
        body={t('habits.archiveBody')}
        confirmLabel={t('common.archive')}
        cancelLabel={t('common.cancel')}
        onConfirm={archive}
        onCancel={() => setConfirmArchive(false)}
      />
    </>
  )
}
