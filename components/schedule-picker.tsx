'use client'

import { useId, useState } from 'react'

import {
  daysForKind,
  normalizeDays,
  scheduleKind,
  weekOrder,
  type ScheduleKind,
  type Weekday,
} from '@/lib/habits/schedule'
import { useI18n, type MessageKey } from '@/lib/i18n'

const OPTIONS: { kind: ScheduleKind; label: MessageKey }[] = [
  { kind: 'everyDay', label: 'form.repeat.everyDay' },
  { kind: 'weekdays', label: 'form.repeat.weekdays' },
  { kind: 'weekend', label: 'form.repeat.weekend' },
  { kind: 'custom', label: 'form.repeat.custom' },
]

const chip =
  'flex min-h-11 cursor-pointer items-center justify-center rounded-md border border-border bg-surface px-2 ' +
  'text-center text-sm font-medium transition-colors hover:bg-surface-2 ' +
  'has-checked:border-primary has-checked:bg-primary-soft has-checked:text-primary-soft-fg ' +
  'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring'

/**
 * Every day / Weekdays / Weekend / Custom (SPECS §6.3). All four produce the
 * same thing — an array of weekdays — so the form only ever sees `days`.
 * "Weekdays" and "Weekend" mean different days in `en` and `ar`.
 */
export function SchedulePicker({
  days,
  onChange,
  describedBy,
}: {
  days: Weekday[]
  onChange: (days: Weekday[]) => void
  describedBy?: string
}) {
  const { t, fmt, locale } = useI18n()
  const name = useId()
  // The mode is state, not derived: toggling a day must not make the buttons vanish
  // when the result happens to equal another option.
  const [mode, setMode] = useState<ScheduleKind>(() => scheduleKind(days, locale))

  function choose(kind: ScheduleKind) {
    setMode(kind)
    if (kind !== 'custom') onChange(daysForKind(kind, locale))
  }

  function toggle(day: Weekday) {
    onChange(normalizeDays(days.includes(day) ? days.filter((d) => d !== day) : [...days, day]))
  }

  return (
    <div>
      <div role="radiogroup" aria-label={t('form.repeat')} aria-describedby={describedBy} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {OPTIONS.map(({ kind, label }) => (
          <label key={kind} className={chip}>
            <input
              type="radio"
              name={name}
              checked={mode === kind}
              onChange={() => choose(kind)}
              className="sr-only"
            />
            {t(label)}
          </label>
        ))}
      </div>

      {mode === 'custom' && (
        <div className="mt-3 grid grid-cols-7 gap-1.5">
          {weekOrder(locale).map((day) => (
            <label key={day} className={`${chip} min-h-12 px-0 text-xs`}>
              <input
                type="checkbox"
                checked={days.includes(day)}
                onChange={() => toggle(day)}
                className="sr-only"
              />
              {fmt.weekday(day, 'short')}
            </label>
          ))}
        </div>
      )}
    </div>
  )
}
