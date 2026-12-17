import type { MessageKey } from '@/lib/i18n'

/**
 * Supabase `error.code` → message. Anything else gets the generic one, including
 * `validation_failed`, which covers more than a bad email address.
 */
const ERRORS: Record<string, MessageKey> = {
  invalid_credentials: 'auth.error.invalidCredentials',
  user_already_exists: 'auth.error.emailTaken',
  email_exists: 'auth.error.emailTaken',
  email_address_invalid: 'auth.error.invalidEmail',
  weak_password: 'auth.error.weakPassword',
  same_password: 'auth.error.samePassword',
  over_request_rate_limit: 'auth.error.rateLimit',
  over_email_send_rate_limit: 'auth.error.rateLimit',
}

export function authErrorKey(code: string | undefined): MessageKey {
  return ERRORS[code ?? ''] ?? 'auth.error.unknown'
}
