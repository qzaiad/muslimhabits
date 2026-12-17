import assert from 'node:assert/strict'
import { test } from 'node:test'

import { authErrorKey } from './auth-errors.ts'

test('known codes get their own message', () => {
  assert.equal(authErrorKey('invalid_credentials'), 'auth.error.invalidCredentials')
  assert.equal(authErrorKey('user_already_exists'), 'auth.error.emailTaken')
  assert.equal(authErrorKey('same_password'), 'auth.error.samePassword')
})

test('a vague or unknown code does not blame the email address', () => {
  for (const code of ['validation_failed', 'something_new', undefined]) {
    assert.equal(authErrorKey(code), 'auth.error.unknown')
  }
})
