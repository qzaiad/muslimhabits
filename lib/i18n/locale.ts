import { useSyncExternalStore } from 'react'

import type { Locale } from '@/lib/habits/types'

import { LOCALE_KEY } from './constants'

/**
 * The active locale lives in localStorage (SPECS §7.11) so that screens which
 * render before a profile is readable are translated too. It is read through
 * `useSyncExternalStore` with an `en` server snapshot: the server can't know the
 * stored value, and reading it during render would break prerendering.
 *
 * For a signed-in user `profiles.locale` is the saved value and this key mirrors it
 * (see lib/store/habit-store.ts).
 */
const listeners = new Set<() => void>()

/** The locale saved in this browser. Browser-only: never call it during render. */
export function readStoredLocale(): Locale {
  try {
    return localStorage.getItem(LOCALE_KEY) === 'ar' ? 'ar' : 'en'
  } catch {
    return 'en'
  }
}

export function subscribeLocale(onChange: () => void) {
  listeners.add(onChange)
  window.addEventListener('storage', onChange)
  return () => {
    listeners.delete(onChange)
    window.removeEventListener('storage', onChange)
  }
}

export function dirOf(locale: Locale): 'rtl' | 'ltr' {
  return locale === 'ar' ? 'rtl' : 'ltr'
}

/** Mirrors the locale onto <html>. The inline script in the root layout does this before first paint. */
export function applyLocaleToDocument(locale: Locale) {
  const root = document.documentElement
  root.lang = locale
  root.dir = dirOf(locale)
}

export function setLocale(locale: Locale) {
  try {
    localStorage.setItem(LOCALE_KEY, locale)
  } catch {
    // Storage can be unavailable (private mode); the change still applies for this page.
  }
  applyLocaleToDocument(locale)
  for (const listener of listeners) listener()
}

export function useLocale(): Locale {
  return useSyncExternalStore(subscribeLocale, readStoredLocale, () => 'en')
}
