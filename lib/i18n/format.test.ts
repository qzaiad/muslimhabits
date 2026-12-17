import assert from 'node:assert/strict'
import { test } from 'node:test'

import { formatFor } from './format.ts'

test('hijri follows the UI language', () => {
  assert.equal(formatFor('en').hijri('2026-12-17'), 'Rajab 8, 1448 AH')
  // Digits follow the platform default for Arabic, like every other `fmt` number.
  const n = new Intl.NumberFormat('ar', { useGrouping: false })
  assert.equal(formatFor('ar').hijri('2026-12-17'), `${n.format(8)} رجب ${n.format(1448)} هـ`)
})

test('hijri starts Ramadan 1447 on 2026-02-18', () => {
  assert.equal(formatFor('en').hijri('2026-02-18'), 'Ramadan 1, 1447 AH')
})
