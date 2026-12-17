'use client'

import Link from 'next/link'
import { useState, type FormEvent } from 'react'

import { Button, PageHeader, TextField } from '@/components/ui'
import { requestPasswordReset } from '@/lib/auth'
import { useI18n, type MessageKey } from '@/lib/i18n'
import { useNotice } from '@/lib/route-state'

export function ForgotPasswordForm() {
  const { t } = useI18n()
  const [email, setEmail] = useState('')
  const [error, setError] = useNotice<MessageKey>()
  const [sent, setSent] = useNotice<boolean>()
  const [pending, setPending] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (pending) return
    const problem = email.includes('@') ? null : 'auth.error.invalidEmail'
    setError(problem)
    if (problem) return

    setPending(true)
    const failure = await requestPasswordReset(email.trim())
    setError(failure)
    setSent(!failure)
    setPending(false)
  }

  return (
    <>
      <PageHeader title={t('auth.forgotTitle')} subtitle={sent ? undefined : t('auth.forgotHint')} />

      {sent ? (
        <p role="status" className="rounded-lg border border-border bg-surface p-4 shadow-card">
          {t('auth.resetSent')}
        </p>
      ) : (
        <form method="post" noValidate onSubmit={submit} className="space-y-4">
          <TextField
            label={t('auth.email')}
            name="email"
            type="email"
            autoComplete="email"
            dir="ltr"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />

          {error && (
            <p role="alert" className="text-sm text-danger">
              {t(error)}
            </p>
          )}

          <Button type="submit" disabled={pending} className="w-full">
            {t('auth.sendResetLink')}
          </Button>
        </form>
      )}

      <p className="mt-6 text-center">
        <Link href="/auth/sign-in" className="font-medium text-primary underline underline-offset-4">
          {t('auth.backToSignIn')}
        </Link>
      </p>
    </>
  )
}
