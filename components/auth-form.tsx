'use client'

import Link from 'next/link'
import { useState, type FormEvent } from 'react'

import { Button, PageHeader, TextField } from '@/components/ui'
import { PASSWORD_MIN, signIn, signUp } from '@/lib/auth'
import { useI18n, type MessageKey } from '@/lib/i18n'
import { useNotice } from '@/lib/route-state'

export function AuthForm({ mode }: { mode: 'signIn' | 'signUp' }) {
  const { t } = useI18n()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useNotice<MessageKey>()
  const [pending, setPending] = useState(false)
  const registering = mode === 'signUp'

  function invalid(): MessageKey | null {
    if (!email.includes('@')) return 'auth.error.invalidEmail'
    if (!password) return 'auth.error.passwordRequired'
    if (registering && password.length < PASSWORD_MIN) return 'auth.error.weakPassword'
    return null
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (pending) return
    const problem = invalid()
    setError(problem)
    if (problem) return

    setPending(true)
    const failure = await (registering ? signUp : signIn)(email.trim(), password)
    if (failure) {
      setError(failure)
      setPending(false)
      return
    }
    // A full load, so the app starts from a clean state with the new session.
    window.location.replace('/today')
  }

  return (
    <>
      <PageHeader title={t(registering ? 'auth.signUpTitle' : 'auth.signInTitle')} />

      {/* `post`, so a submit before the page is interactive can't put the password in the URL. */}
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

        <TextField
          label={t('auth.password')}
          hint={registering ? t('auth.passwordHint') : undefined}
          name="password"
          type="password"
          autoComplete={registering ? 'new-password' : 'current-password'}
          dir="ltr"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        {!registering && (
          <p className="text-end text-sm">
            <Link href="/auth/forgot-password" className="font-medium text-primary underline underline-offset-4">
              {t('auth.forgotPassword')}
            </Link>
          </p>
        )}

        {error && (
          <p role="alert" className="text-sm text-danger">
            {t(error)}
          </p>
        )}

        <Button type="submit" disabled={pending} className="w-full">
          {t(registering ? 'auth.signUp' : 'auth.signIn')}
        </Button>
      </form>

      <p className="mt-6 text-center text-muted">
        {t(registering ? 'auth.haveAccount' : 'auth.noAccount')}{' '}
        <Link
          href={registering ? '/auth/sign-in' : '/auth/sign-up'}
          className="font-medium text-primary underline underline-offset-4"
        >
          {t(registering ? 'auth.signIn' : 'auth.signUp')}
        </Link>
      </p>
    </>
  )
}
