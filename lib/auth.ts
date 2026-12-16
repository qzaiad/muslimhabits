import type { MessageKey } from '@/lib/i18n'
import { readStoredLocale } from '@/lib/i18n/locale'
import { createClient } from '@/lib/supabase/client'
import { browserTimezone } from '@/lib/timezone'

/**
 * Email and password sign-in and sign-up (SPECS §7.1). Browser-only. The caller follows
 * success with a full page load. Sign out lives with the data it has to drop, in
 * lib/store/habit-store.ts.
 */

/** Supabase `error.code` → message. Anything else gets the generic one. */
const ERRORS: Record<string, MessageKey> = {
  invalid_credentials: 'auth.error.invalidCredentials',
  user_already_exists: 'auth.error.emailTaken',
  email_exists: 'auth.error.emailTaken',
  email_address_invalid: 'auth.error.invalidEmail',
  validation_failed: 'auth.error.invalidEmail',
  weak_password: 'auth.error.weakPassword',
  over_request_rate_limit: 'auth.error.rateLimit',
  over_email_send_rate_limit: 'auth.error.rateLimit',
}

function messageFor(code: string | undefined): MessageKey {
  return ERRORS[code ?? ''] ?? 'auth.error.unknown'
}

/** Returns null on success, otherwise what to tell the user. */
export async function signIn(email: string, password: string): Promise<MessageKey | null> {
  const { error } = await createClient().auth.signInWithPassword({ email, password })
  return error ? messageFor(error.code) : null
}

export async function signUp(email: string, password: string): Promise<MessageKey | null> {
  const supabase = createClient()
  const { data, error } = await supabase.auth.signUp({ email, password })
  if (error) return messageFor(error.code)
  // No session means the project has been set to require email confirmation.
  if (!data.session) return 'auth.confirmEmail'

  // The database trigger has already created the profile, on UTC. Save the real timezone
  // now, or "today" is wrong until it is changed in Settings. A failure here does not undo
  // the sign-up.
  const saved = await supabase
    .from('profiles')
    .update({ timezone: browserTimezone(), locale: readStoredLocale() })
    .eq('user_id', data.session.user.id)
  if (saved.error) console.error('Saving the new profile failed', saved.error)
  return null
}
