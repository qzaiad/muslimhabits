'use client'

import { useId, useMemo } from 'react'

import { useI18n } from '@/lib/i18n'

/**
 * A native <select> over `Intl.supportedValuesOf('timeZone')` (SPECS §7.2): type-to-search
 * for free, no custom combobox. Only render this once the browser is available —
 * the supported list differs between Node and browsers.
 */
export function TimezoneSelect({ value, onChange }: { value: string; onChange: (timezone: string) => void }) {
  const { t } = useI18n()
  const id = useId()

  const zones = useMemo(() => {
    const supported = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : []
    // Keep the saved value selectable even if this browser's list doesn't include it.
    return [...new Set(['UTC', ...supported, value])].sort()
  }, [value])

  return (
    <>
      <label htmlFor={id} className="sr-only">
        {t('settings.timezone')}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        dir="ltr"
        className="min-h-11 w-full rounded-md border border-border bg-surface px-3 text-base text-fg"
      >
        {zones.map((zone) => (
          <option key={zone} value={zone}>
            {zone}
          </option>
        ))}
      </select>
    </>
  )
}
