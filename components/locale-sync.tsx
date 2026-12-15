'use client'

import { useLayoutEffect } from 'react'

import { applyLocaleToDocument, useLocale } from '@/lib/i18n/locale'

/**
 * Keeps <html lang dir> in step with the locale. The inline script in the root
 * layout already sets them before first paint; this re-applies them after
 * hydration and whenever the locale changes (React Strict Mode also resets
 * <html> attributes on its dev remount, which this repairs).
 */
export function LocaleSync() {
  const locale = useLocale()
  useLayoutEffect(() => {
    applyLocaleToDocument(locale)
  }, [locale])
  return null
}
