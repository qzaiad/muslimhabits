import { authErrorKey } from '@/lib/auth-errors'
import type { MessageKey } from '@/lib/i18n'
import { readStoredLocale } from '@/lib/i18n/locale'
import { createClient } from '@/lib/supabase/client'
import { browserTimezone } from '@/lib/timezone'

/**
 * Email and password sign-in and sign-up (SPECS §7.1). Browser-only. The caller follows
 * success with a full page load. Sign out lives with the data it has to drop, in
 * lib/store/habit-store.ts.
 */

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
