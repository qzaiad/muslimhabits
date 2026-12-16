'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

import { ChevronEndIcon, ChevronStartIcon, PlusIcon } from '@/components/icons'
import { HabitForm } from '@/components/habit-form'
import { PresetPickCard } from '@/components/preset-card'
import { PageHeader, PageSkeleton } from '@/components/ui'
import { PRESETS, presetTitle, type Preset } from '@/lib/habits/presets'
import { EVERY_DAY, isScheduledOn } from '@/lib/habits/schedule'
import type { HabitInput } from '@/lib/habits/types'
import { useI18n } from '@/lib/i18n'
import { useOnScreen } from '@/lib/route-state'
import { createHabit, useAppData, type AppData } from '@/lib/store/habit-store'

export function NewHabitView() {
  const data = useAppData()
  return data ? <NewHabitContent data={data} /> : <PageSkeleton />
}

// `null` = the picker; otherwise the form, opened from a preset or as a custom habit.
type Step = null | { preset: Preset | null }

function NewHabitContent({ data }: { data: AppData }) {
  const { t, locale } = useI18n()
  const router = useRouter()
  const [step, setStep] = useState<Step>(null)
  const onScreen = useOnScreen()

  async function save(input: HabitInput) {
    const result = await createHabit(input)
    if (!result.ok) return false
    // This route stays mounted (hidden) after navigating away, so reset it here
    // or "Add habit" would reopen on the previous form.
    setStep(null)
    // After a slow save the user may have moved on; don't pull them back.
    if (onScreen.current) router.push(isScheduledOn(result.habit, data.today) ? '/today' : '/habits')
    return true
  }

  if (step) {
    const { preset } = step
    // A preset's title is copied in the active locale and then owned by the habit (SPECS §7.5, §7.6).
    const initial: HabitInput = preset
      ? { presetSlug: preset.slug, title: presetTitle(preset, locale), daysOfWeek: preset.daysOfWeek, reminderTime: null }
      : { presetSlug: null, title: '', daysOfWeek: [...EVERY_DAY], reminderTime: null }

    return (
      <>
        <button
          type="button"
          onClick={() => setStep(null)}
          className="mb-4 inline-flex min-h-9 items-center gap-1 text-muted hover:text-fg"
        >
          <ChevronStartIcon className="size-5" />
          {t('common.back')}
        </button>
        <PageHeader title={preset ? presetTitle(preset, locale) : t('new.custom')} />
        <HabitForm
          key={preset?.slug ?? 'custom'}
          initial={initial}
          submitLabel={t('form.add')}
          onSubmit={save}
          onCancel={() => setStep(null)}
        />
      </>
    )
  }

  return (
    <>
      <PageHeader title={t('new.title')} subtitle={t('new.choose')} />

      <section aria-labelledby="presets-heading">
        <h2 id="presets-heading" className="mb-3 font-medium">
          {t('new.presets')}
        </h2>
        <ul className="space-y-3">
          {PRESETS.map((preset) => (
            <li key={preset.slug}>
              <PresetPickCard preset={preset} onPick={(p) => setStep({ preset: p })} />
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="custom-heading" className="mt-8">
        <h2 id="custom-heading" className="mb-3 font-medium">
          {t('new.custom')}
        </h2>
        <button
          type="button"
          onClick={() => setStep({ preset: null })}
          className="flex w-full items-center gap-3 rounded-lg border border-dashed border-border bg-surface p-4 text-start transition-colors hover:bg-surface-2"
        >
          <PlusIcon className="size-5 text-primary" />
          <span className="flex-1 text-muted">{t('new.customHint')}</span>
          <ChevronEndIcon className="size-5 text-muted" />
        </button>
      </section>
    </>
  )
}
