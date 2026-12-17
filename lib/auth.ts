import { authErrorKey } from '@/lib/auth-errors'
import type { MessageKey } from '@/lib/i18n'
import { readStoredLocale } from '@/lib/i18n/locale'
import { createClient } from '@/lib/supabase/client'
import { browserTimezone } from '@/lib/timezone'

/**
 * Email and password sign-in, sign-up and password reset (SPECS §7.1). Browser-only. The
 * caller follows a success that changes the session with a full page load. Sign out lives with the data it has to drop, in
 * lib/store/habit-store.ts.
 */

export const PASSWORD_MIN = 6

/** Returns null on success, otherwise what to tell the user. */
export async function signIn(email: string, password: string): Promise<MessageKey | null> {
  const { error } = await createClient().auth.signInWithPassword({ email, password })
  return error ? authErrorKey(error.code) : null
}

export async function signUp(email: string, password: string): Promise<MessageKey | null> {
  const { data, error } = await createClient().auth.signUp({
    email,
    password,
    // The database trigger that creates the profile reads these, so it never starts on
    // the wrong day or in the wrong language.
    options: { data: { timezone: browserTimezone(), locale: readStoredLocale() } },
  })
  if (error) return authErrorKey(error.code)
  // No session means the project has been set to require email confirmation.
  return data.session ? null : 'auth.confirmEmail'
}

/** Emails a reset link. Succeeds for an unknown address too, so accounts can't be probed. */
export async function requestPasswordReset(email: string): Promise<MessageKey | null> {
  const { error } = await createClient().auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/auth/reset-password`,
  })
  return error ? authErrorKey(error.code) : null
}

/**
 * For the page the reset link opens. The client signs in from the link's `code` as it
 * starts, then removes it from the URL. A `code` or `error` still there means the link
 * failed, and any session found belongs to someone already signed in here.
 */
export async function canSetPassword(): Promise<boolean> {
  // Waits for the client to finish with the URL.
  const { data } = await createClient().auth.getSession()
  const linkFailed = /[?#&](code|error|error_code)=/.test(window.location.href)
  return !linkFailed && data.session !== null
}

export async function updatePassword(password: string): Promise<MessageKey | null> {
  const { error } = await createClient().auth.updateUser({ password })
  return error ? authErrorKey(error.code) : null
}
