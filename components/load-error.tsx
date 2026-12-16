'use client'

import { Button } from '@/components/ui'
import { useI18n } from '@/lib/i18n'
import { retryLoad, signOut } from '@/lib/store/habit-store'

/** Shown when the first load fails. Sign out is here too, as Settings is out of reach. */
export function LoadError() {
  const { t } = useI18n()
  return (
    <div role="alert" className="rounded-lg border border-dashed border-border p-8 text-center">
      <p className="text-muted">{t('error.load')}</p>
      <div className="mt-4 flex justify-center gap-2">
        <Button onClick={retryLoad}>{t('common.retry')}</Button>
        <Button variant="ghost" onClick={() => void signOut()}>
          {t('settings.signOut')}
        </Button>
      </div>
    </div>
  )
}
