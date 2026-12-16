'use client'

import { useId, useLayoutEffect, useState, type ReactNode } from 'react'

import { SchedulePicker } from '@/components/schedule-picker'
import { Button, Switch, fieldClass } from '@/components/ui'
import { TITLE_MAX, type Weekday } from '@/lib/habits/schedule'
import type { HabitInput } from '@/lib/habits/types'
import { useI18n, type MessageKey } from '@/lib/i18n'
import { useNotice } from '@/lib/route-state'

type Fields = { title: string; days: Weekday[]; reminderOn: boolean; reminderTime: string }

function Section({ label, htmlFor, children }: { label: string; htmlFor?: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      {htmlFor ? (
        <label htmlFor={htmlFor} className="block text-sm font-medium">
          {label}
        </label>
      ) : (
        <p className="text-sm font-medium">{label}</p>
      )}
      {children}
    </div>
  )
}

function FieldError({ id, message }: { id: string; message: string | null }) {
  if (!message) return null
  return (
    <p id={id} role="alert" className="text-sm text-danger">
      {message}
    </p>
  )
}

/**
 * The habit form shared by Add and Edit: title, repeat schedule, optional reminder.
 * The rules here (title 1–80 after trim, at least one weekday, reminder time when the
 * toggle is on) match the database `check` constraints in SPECS §10.3 — the form is
 * only a courtesy; the data layer validates again.
 */
export function HabitForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
  extraActions,
  discardOnLeave = false,
}: {
  initial: HabitInput
  submitLabel: string
  /** Resolves to false when saving failed, so the form can say so and keep the draft. */
  onSubmit: (input: HabitInput) => Promise<boolean>
  onCancel: () => void
  extraActions?: ReactNode
  /** Drop unsaved changes when the route is left, as Cancel on an edit should. */
  discardOnLeave?: boolean
}) {
  const { t } = useI18n()
  // Null until the user changes something, so an untouched form follows `initial` when the
  // habit changes elsewhere, and a draft survives archive, restore and refetches.
  const [draft, setDraft] = useState<Fields | null>(null)
  const fields: Fields = draft ?? {
    title: initial.title,
    days: initial.daysOfWeek,
    reminderOn: initial.reminderTime !== null,
    reminderTime: initial.reminderTime ?? '',
  }
  const { title, days, reminderOn, reminderTime } = fields
  const change = (next: Partial<Fields>) => setDraft({ ...fields, ...next })
  const [attempted, setAttempted] = useState(false)
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useNotice<boolean>()

  // Next only hides a page you leave, so an abandoned draft has to be cleared by hand.
  useLayoutEffect(() => {
    if (!discardOnLeave) return
    return () => {
      setDraft(null)
      setAttempted(false)
    }
  }, [discardOnLeave])

  const ids = { title: useId(), titleError: useId(), daysError: useId(), time: useId(), timeError: useId() }

  const errors: Record<'title' | 'days' | 'reminder', MessageKey | null> = {
    title: title.trim().length === 0 ? 'form.titleRequired' : null,
    days: days.length === 0 ? 'form.daysRequired' : null,
    reminder: reminderOn && reminderTime === '' ? 'form.reminderTimeRequired' : null,
  }
  const show = (key: keyof typeof errors) => (attempted && errors[key] ? t(errors[key]) : null)

  return (
    <form
      noValidate
      className="space-y-6"
      onSubmit={async (e) => {
        e.preventDefault()
        setAttempted(true)
        if (pending || errors.title || errors.days || errors.reminder) return
        setPending(true)
        setFailed(false)
        const saved = await onSubmit({
          presetSlug: initial.presetSlug,
          title: title.trim(),
          daysOfWeek: days,
          reminderTime: reminderOn ? reminderTime : null,
        })
        // The route stays mounted after navigating away, so leave the button usable.
        setPending(false)
        setFailed(!saved)
      }}
    >
      <Section label={t('form.title')} htmlFor={ids.title}>
        <input
          id={ids.title}
          type="text"
          dir="auto"
          value={title}
          maxLength={TITLE_MAX}
          onChange={(e) => change({ title: e.target.value })}
          aria-invalid={show('title') !== null}
          aria-describedby={show('title') ? ids.titleError : undefined}
          className={fieldClass}
        />
        <FieldError id={ids.titleError} message={show('title')} />
      </Section>

      <Section label={t('form.repeat')}>
        <SchedulePicker days={days} onChange={(next) => change({ days: next })} describedBy={show('days') ? ids.daysError : undefined} />
        <FieldError id={ids.daysError} message={show('days')} />
      </Section>

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm font-medium">{t('form.reminder')}</span>
          <Switch checked={reminderOn} onChange={(next) => change({ reminderOn: next })} label={t('form.reminderToggle')} />
        </div>
        {reminderOn && (
          <>
            <div className="space-y-2">
              <label htmlFor={ids.time} className="block text-sm text-muted">
                {t('form.reminderTime')}
              </label>
              <input
                id={ids.time}
                type="time"
                value={reminderTime}
                onChange={(e) => change({ reminderTime: e.target.value })}
                aria-invalid={show('reminder') !== null}
                aria-describedby={show('reminder') ? ids.timeError : undefined}
                className={`${fieldClass} sm:max-w-48`}
              />
              <FieldError id={ids.timeError} message={show('reminder')} />
            </div>
            {/* Reminders are best-effort, in-page only (SPECS §7.9): the UI must say so. */}
            <p className="text-sm text-muted">{t('reminder.openOnlyNote')}</p>
          </>
        )}
      </div>

      {failed && (
        <p role="alert" className="text-sm text-danger">
          {t('error.save')}
        </p>
      )}

      <div className="flex flex-wrap gap-2 pt-2">
        <Button type="submit" disabled={pending}>
          {submitLabel}
        </Button>
        <Button variant="secondary" onClick={onCancel} disabled={pending}>
          {t('common.cancel')}
        </Button>
        {extraActions}
      </div>
    </form>
  )
}
