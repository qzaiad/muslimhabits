import type { ISODate, Locale } from '@/lib/habits/types'

/**
 * Locale-aware formatting, built on `Intl` so dates, times and numbers
 * follow the active language (SPECS §7.11). Numerals follow the platform
 * default for the locale; if Western digits are wanted in Arabic, this is
 * the one place to add `numberingSystem: 'latn'`.
 *
 * Calendar dates are `YYYY-MM-DD` strings. They are formatted as UTC midnight,
 * so the viewer's timezone can never shift the day.
 */
function utcDate(date: ISODate): Date {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

/** Any UTC date that falls on weekday `day` (0 = Sunday). 2023-01-01 was a Sunday. */
function dateForWeekday(day: number): Date {
  return new Date(Date.UTC(2023, 0, 1 + day))
}

export type Format = ReturnType<typeof createFormat>

function createFormat(locale: Locale) {
  const number = new Intl.NumberFormat(locale)
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 })
  const dateLong = new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
  const dateShort = new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
  const weekdayLong = new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' })
  const weekdayShort = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' })
  const clock = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' })
  const list = new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' })

  return {
    number: (n: number) => number.format(n),
    percent: (ratio: number) => percent.format(ratio),
    /** "Tuesday, December 15, 2026" */
    date: (date: ISODate) => dateLong.format(utcDate(date)),
    /** "Dec 15, 2026" */
    dateShort: (date: ISODate) => dateShort.format(utcDate(date)),
    /** "Rajab 8, 1448 AH", in English in every locale. */
    hijri: (date: ISODate) => hijriLong.format(utcDate(date)),
    weekday: (day: number, style: 'long' | 'short' = 'long') =>
      (style === 'long' ? weekdayLong : weekdayShort).format(dateForWeekday(day)),
    list: (items: string[]) => list.format(items),
    /** A reminder's `HH:mm` as a localized time of day. */
    clock: (hhmm: string) => {
      const [h, m] = hhmm.split(':').map(Number)
      return clock.format(new Date(Date.UTC(2000, 0, 1, h, m)))
    },
    /** The time of day an instant falls on in `timeZone`. */
    timeOf: (timestamp: string, timeZone: string) =>
      new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone }).format(
        new Date(timestamp),
      ),
  }
}

/**
 * Hijri dates are always shown in English with Western digits, whatever the
 * UI language. Umm al-Qura is the tabular calendar Intl ships; a day computed
 * this way can differ by one from a local moon-sighting announcement.
 */
const hijriLong = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

const cache = new Map<Locale, Format>()

export function formatFor(locale: Locale): Format {
  let f = cache.get(locale)
  if (!f) {
    f = createFormat(locale)
    cache.set(locale, f)
  }
  return f
}
