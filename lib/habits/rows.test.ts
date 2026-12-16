import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import { addCompletions, toCompletion, toHabit, toProfile } from './rows.ts'

const row = {
  id: 'h1',
  user_id: 'u1',
  preset_slug: null,
  title: 'Read',
  days_of_week: [1, 3],
  earlier_schedules: [],
  reminder_time: '07:30:00',
  start_date: '2026-12-01',
  created_at: '2026-12-01T08:00:00+00:00',
  updated_at: '2026-12-01T08:00:00.5+00:00',
  archived_at: null,
}

describe('toHabit', () => {
  test('drops the seconds Postgres adds to a time', () => {
    assert.equal(toHabit(row).reminderTime, '07:30')
    assert.equal(toHabit({ ...row, reminder_time: null }).reminderTime, null)
  })

  test('gives timestamps one width, so they sort as strings', () => {
    const habit = toHabit(row)
    assert.equal(habit.createdAt, '2026-12-01T08:00:00.000Z')
    assert.equal(habit.updatedAt, '2026-12-01T08:00:00.500Z')
    assert.equal(habit.archivedAt, null)
  })

  test('reads the earlier schedules the database trigger writes', () => {
    const earlier_schedules = [{ until: '2026-12-10', daysOfWeek: [5] }]
    assert.deepEqual(toHabit({ ...row, earlier_schedules }).earlierSchedules, earlier_schedules)
  })

  test('skips malformed earlier schedules', () => {
    for (const earlier_schedules of [{}, 'x', [null, 1, { until: 2, daysOfWeek: [1] }, { until: '2026-12-10' }]]) {
      assert.deepEqual(toHabit({ ...row, earlier_schedules }).earlierSchedules, [])
    }
  })
})

test('toCompletion keeps the local date exactly as stored', () => {
  const completion = toCompletion({
    id: 'c1',
    habit_id: 'h1',
    occurrence_date: '2026-12-16',
    completed_at: '2026-12-15T22:30:00.123456+00:00',
    timezone_at_completion: 'Asia/Riyadh',
  })
  assert.equal(completion.occurrenceDate, '2026-12-16')
  assert.equal(completion.completedAt, '2026-12-15T22:30:00.123Z')
})

test('toProfile renames the columns', () => {
  assert.deepEqual(toProfile({ locale: 'ar', timezone: 'Asia/Riyadh', onboarding_completed: true }), {
    locale: 'ar',
    timezone: 'Asia/Riyadh',
    onboardingCompleted: true,
  })
})

test('a timezone the browser cannot format falls back to UTC', () => {
  for (const timezone of ['posix/Asia/Riyadh', 'posixrules', 'Mars/Base', '']) {
    assert.equal(toProfile({ locale: 'en', timezone, onboarding_completed: true }).timezone, 'UTC')
  }
})

test('addCompletions adds only unknown ids, and keeps the list when there are none', () => {
  const completion = (id: string) => ({
    id,
    habitId: 'h1',
    occurrenceDate: '2026-12-16',
    completedAt: '2026-12-16T08:00:00.000Z',
    timezoneAtCompletion: 'UTC',
  })
  const known = [completion('a'), completion('b')]
  assert.equal(addCompletions(known, [completion('b')]), known)
  assert.deepEqual(
    addCompletions(known, [completion('b'), completion('c')]).map((c) => c.id),
    ['a', 'b', 'c'],
  )
})
