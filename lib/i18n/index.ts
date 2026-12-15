import { useMemo } from 'react'

import { weekOrder, type Weekday } from '@/lib/habits/schedule'
import type { Locale } from '@/lib/habits/types'
import ar from '@/messages/ar.json'
import en from '@/messages/en.json'

import { formatFor } from './format'
import { dirOf, useLocale } from './locale'

export { setLocale, useLocale } from './locale'

/** One flat JSON file per locale (SPECS §7.11). `ar` must define every key `en` does. */
export type MessageKey = keyof typeof en
const messages = { en, ar } satisfies Record<Locale, Record<MessageKey, string>>

export type Translate = (key: MessageKey, params?: Record<string, string | number>) => string

function translate(locale: Locale, key: MessageKey, params?: Record<string, string | number>): string {
  const text = messages[locale][key] ?? messages.en[key]
  if (!params) return text
  return text.replace(/\{(\w+)\}/g, (match, name: string) => String(params[name] ?? match))
}

/** Everything a component needs to render text for the active locale. */
export function useI18n() {
  const locale = useLocale()
  return useMemo(() => {
    const fmt = formatFor(locale)
    const t: Translate = (key, params) => translate(locale, key, params)

    /** "Every day", "Fridays", or "Monday, Wednesday, and Saturday". */
    function describeSchedule(days: readonly number[]): string {
      const present = new Set(days)
      const ordered = weekOrder(locale).filter((d) => present.has(d))
      if (ordered.length === 7) return t('schedule.everyDay')
      if (ordered.length === 1) return t(`schedule.every.${ordered[0] as Weekday}`)
      return fmt.list(ordered.map((d) => fmt.weekday(d)))
    }

    function describeReminder(time: string | null): string {
      return time ? t('reminder.at', { time: fmt.clock(time) }) : t('reminder.none')
    }

    return { locale, dir: dirOf(locale), t, fmt, describeSchedule, describeReminder }
  }, [locale])
}
