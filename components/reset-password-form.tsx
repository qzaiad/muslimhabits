'use client'

import Link from 'next/link'
import { useEffect, useState, type FormEvent } from 'react'

import { Button, PageHeader, PageSkeleton, TextField, buttonClass } from '@/components/ui'
import { PASSWORD_MIN, canSetPassword, updatePassword } from '@/lib/auth'
import { useI18n, type MessageKey } from '@/lib/i18n'
import { useNotice } from '@/lib/route-state'

export function ResetPasswordForm() {
  const { t } = useI18n()
  /** Null until the email link has been checked. */
  const [allowed, setAllowed] = useState<boolean | null>(null)
  const [password, setPassword] = useState('')
  const [error, setError] = useNotice<MessageKey>()
  const [pending, setPending] = useState(false)

  useEffect(() => {
    void canSetPassword().then(setAllowed)
  }, [])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (pending) return
    const problem = password.length < PASSWORD_MIN ? 'auth.error.weakPassword' : null
    setError(problem)
    if (problem) return

    setPending(true)
    const failure = await updatePassword(password)
    if (failure) {
      setError(failure)
      setPending(false)
      return
    }
    // A full load, so the app starts from a clean state with the new session.
    window.location.replace('/today')
  }

  if (allowed === null) return <PageSkeleton />

  return (
    <>
      <PageHeader title={t('auth.resetTitle')} />

      {allowed ? (
        <form method="post" noValidate onSubmit={submit} className="space-y-4">
          <TextField
            label={t('auth.newPassword')}
            hint={t('auth.passwordHint')}
            name="password"
            type="password"
            autoComplete="new-password"
            dir="ltr"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          {error && (
            <p role="alert" className="text-sm text-danger">
              {t(error)}
            </p>
          )}

          <Button type="submit" disabled={pending} className="w-full">
            {t('auth.savePassword')}
          </Button>
        </form>
      ) : (
        <div className="space-y-4">
          <p role="alert">{t('auth.resetInvalid')}</p>
          <Link href="/auth/forgot-password" className={`${buttonClass()} w-full`}>
            {t('auth.requestNewLink')}
          </Link>
        </div>
      )}
    </>
  )
}
