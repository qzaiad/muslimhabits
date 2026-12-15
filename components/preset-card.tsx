'use client'

import { CheckIcon, ChevronEndIcon } from '@/components/icons'
import { presetDescription, presetTitle, type Preset } from '@/lib/habits/presets'
import { useI18n } from '@/lib/i18n'

/** Localized title, description and default schedule. Read live from the preset constant (SPECS §7.11). */
function PresetBody({ preset }: { preset: Preset }) {
  const { locale, describeSchedule } = useI18n()
  const description = presetDescription(preset, locale)
  return (
    <span className="min-w-0 flex-1">
      <span className="block font-medium">{presetTitle(preset, locale)}</span>
      {description && <span className="mt-0.5 block text-sm text-muted">{description}</span>}
      <span className="mt-1.5 block text-xs font-medium text-primary">{describeSchedule(preset.daysOfWeek)}</span>
    </span>
  )
}

/** Add Habit: choosing a preset opens the form with it filled in. */
export function PresetPickCard({ preset, onPick }: { preset: Preset; onPick: (preset: Preset) => void }) {
  return (
    <button
      type="button"
      onClick={() => onPick(preset)}
      className="flex w-full items-center gap-3 rounded-lg border border-border bg-surface p-4 text-start shadow-card transition-colors hover:bg-surface-2"
    >
      <PresetBody preset={preset} />
      <ChevronEndIcon className="size-5 text-muted" />
    </button>
  )
}

/** Onboarding: presets are plain checkboxes — no reminders yet (SPECS §7.2). */
export function PresetCheckCard({
  preset,
  checked,
  onChange,
}: {
  preset: Preset
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-border bg-surface p-4 shadow-card transition-colors has-checked:border-primary has-checked:bg-primary-soft has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <PresetBody preset={preset} />
      <span
        aria-hidden="true"
        className="grid size-6 shrink-0 place-items-center rounded-md border border-border bg-surface text-transparent peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-fg"
      >
        <CheckIcon className="size-4" />
      </span>
    </label>
  )
}
