import assert from 'node:assert/strict'
import { test } from 'node:test'

import { formatFor } from './format.ts'

test('hijri is English with Western digits in every locale', () => {
  assert.equal(formatFor('en').hijri('2026-12-17'), 'Rajab 8, 1448 AH')
  assert.equal(formatFor('ar').hijri('2026-12-17'), 'Rajab 8, 1448 AH')
})

test('hijri starts Ramadan 1447 on 2026-02-18', () => {
  assert.equal(formatFor('en').hijri('2026-02-18'), 'Ramadan 1, 1447 AH')
})
