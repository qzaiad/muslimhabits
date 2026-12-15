'use client'

import { useLayoutEffect } from 'react'

import { applyLocaleToDocument, readStoredLocale, subscribeLocale } from '@/lib/i18n/locale'

/**
 * Keeps <html lang dir> in step with the saved locale. The inline script in the root
 * layout already sets them before first paint; this re-applies them after mount (React
 * Strict Mode resets <html> attributes on its dev remount) and when another tab changes
 * the locale. `setLocale` applies same-tab changes itself.
 *
 * It must read the *stored* locale rather than `useLocale()`: during hydration that hook
 * still returns the server snapshot ('en'), and applying it would flip an Arabic page to
 * LTR for a frame before the store catches up.
 */
export function LocaleSync() {
  useLayoutEffect(() => {
    const apply = () => applyLocaleToDocument(readStoredLocale())
    apply()
    return subscribeLocale(apply)
  }, [])
  return null
}
