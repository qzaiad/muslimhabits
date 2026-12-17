'use client'

import { useState, type ReactNode } from 'react'

import { BellIcon } from '@/components/icons'
import { LanguageSwitch } from '@/components/language-switch'
import { TimezoneSelect } from '@/components/timezone-select'
import { Button, PageHeader, PageSkeleton } from '@/components/ui'
import { useI18n, type MessageKey } from '@/lib/i18n'
import { useNotice } from '@/lib/route-state'
import {
  requestNotificationPermission,
  useNotificationPermission,
  type PermissionState,
} from '@/lib/notifications'
import { signOut, updateProfile, useAppData, type AppData } from '@/lib/store/habit-store'

export function SettingsView({ version }: { version: string }) {
  const data = useAppData()
  return data ? <SettingsContent data={data} version={version} /> : <PageSkeleton />
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-border bg-surface p-4 shadow-card">
      <h2 className="mb-3 font-medium">{title}</h2>
      <div className="space-y-3">{children}</div>
    </section>
  )
}

const PERMISSION_LABEL: Record<PermissionState, MessageKey> = {
  default: 'settings.notifications.default',
  granted: 'settings.notifications.granted',
  denied: 'settings.notifications.denied',
  unsupported: 'settings.notifications.unsupported',
}

const PERMISSION_STYLE: Record<PermissionState, string> = {
  default: 'bg-surface-2 text-muted',
  granted: 'bg-primary-soft text-primary-soft-fg',
  denied: 'bg-danger-soft text-danger',
  unsupported: 'bg-surface-2 text-muted',
}

function SettingsContent({ data, version }: { data: AppData; version: string }) {
  const { t } = useI18n()
  const permission = useNotificationPermission()
  const [failed, setFailed] = useNotice<boolean>()
  const [signingOut, setSigningOut] = useState(false)

  async function save(patch: Parameters<typeof updateProfile>[0]) {
    setFailed(!(await updateProfile(patch)))
  }

  return (
    <>
      <PageHeader title={t('settings.title')} />

      {failed && (
        <p role="alert" className="mb-3 text-sm text-danger">
          {t('error.save')}
        </p>
      )}

      <div className="space-y-4">
        <Card title={t('settings.language')}>
          <LanguageSwitch onSelect={(locale) => void save({ locale })} />
        </Card>

        <Card title={t('settings.timezone')}>
          <TimezoneSelect
            value={data.profile.timezone}
            onChange={(timezone) => void save({ timezone })}
          />
        </Card>

        <Card title={t('settings.notifications')}>
          {permission && (
            <>
              <p
                className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-medium ${PERMISSION_STYLE[permission]}`}
              >
                <BellIcon className="size-4" />
                {t(PERMISSION_LABEL[permission])}
              </p>
              {/* Never prompts again after a denial: the browser's own settings are the only way back. */}
              {permission === 'denied' && (
                <p className="text-sm text-danger">{t('settings.notifications.deniedHelp')}</p>
              )}
              <p className="text-sm text-muted">{t('reminder.openOnlyNote')}</p>
              <Button
                variant="secondary"
                disabled={permission !== 'default'}
                onClick={() => void requestNotificationPermission()}
              >
                {t('settings.notifications.enable')}
              </Button>
            </>
          )}
        </Card>

        <Card title={t('settings.signOut')}>
          <Button
            variant="secondary"
            disabled={signingOut}
            onClick={() => {
              setSigningOut(true)
              void signOut()
            }}
          >
            {t('settings.signOut')}
          </Button>
        </Card>
      </div>

      <p className="mt-8 text-center text-sm text-muted">{t('settings.version', { version })}</p>
    </>
  )
}
