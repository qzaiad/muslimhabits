'use client'

import { useId } from 'react'

import type { Locale } from '@/lib/habits/types'
import { setLocale, useI18n } from '@/lib/i18n'

// Each language is always named in itself, so it can be found whichever one is active.
const LANGUAGES: { locale: Locale; name: string }[] = [
  { locale: 'en', name: 'English' },
  { locale: 'ar', name: 'العربية' },
]

/** Changing the language flips translations and direction immediately (SPECS §7.2, §9.6). */
export function LanguageSwitch({ onSelect }: { onSelect?: (locale: Locale) => void }) {
  const { locale, t } = useI18n()
  const name = useId()

  return (
    <div role="radiogroup" aria-label={t('settings.language')} className="grid grid-cols-2 gap-2">
      {LANGUAGES.map((language) => (
        <label
          key={language.locale}
          lang={language.locale}
          className="flex min-h-11 cursor-pointer items-center justify-center rounded-md border border-border bg-surface px-3 font-medium transition-colors hover:bg-surface-2 has-checked:border-primary has-checked:bg-primary-soft has-checked:text-primary-soft-fg has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring"
        >
          <input
            type="radio"
            name={name}
            checked={locale === language.locale}
            onChange={() => {
              setLocale(language.locale)
              onSelect?.(language.locale)
            }}
            className="sr-only"
          />
          {language.name}
        </label>
      ))}
    </div>
  )
}
