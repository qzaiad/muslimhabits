import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import {
  addDays,
  compareForToday,
  completionRate30,
  currentStreak,
  daysForKind,
  daysOn,
  dueOn,
  isScheduledOn,
  longestStreak,
  sameDays,
  scheduleKind,
  todayIn,
  validateHabitInput,
  weekOrder,
  weekdayOf,
  weekdaysFor,
  weekendFor,
  withScheduleChange,
  type Span,
} from './schedule.ts'

const set = (...dates: string[]) => new Set(dates)
const daily = (startDate: string, extra: Partial<Span> = {}): Span => ({
  daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
  startDate,
  ...extra,
})

describe('dates', () => {
  test('weekdayOf uses 0 = Sunday', () => {
    assert.equal(weekdayOf('2026-12-13'), 0) // Sunday
    assert.equal(weekdayOf('2026-12-14'), 1) // Monday
    assert.equal(weekdayOf('2026-12-18'), 5) // Friday
    assert.equal(weekdayOf('2026-12-19'), 6) // Saturday
  })

  test('addDays crosses month and year boundaries', () => {
    assert.equal(addDays('2026-12-31', 1), '2027-01-01')
    assert.equal(addDays('2027-03-01', -1), '2027-02-28')
    assert.equal(addDays('2028-02-28', 1), '2028-02-29')
  })

  test('todayIn follows the profile timezone, not the server', () => {
    const now = new Date('2026-12-15T22:30:00Z')
    assert.equal(todayIn('UTC', now), '2026-12-15')
    assert.equal(todayIn('Asia/Riyadh', now), '2026-12-16') // UTC+3, already past midnight
    assert.equal(todayIn('America/Los_Angeles', now), '2026-12-15')
  })
})

describe('schedule', () => {
  test('a daily habit is due every day', () => {
    const h = daily('2026-12-01')
    for (let i = 0; i < 7; i++) assert.ok(isScheduledOn(h, addDays('2026-12-13', i)))
  })

  test('a Friday-only habit is due only on Friday', () => {
    const h = { daysOfWeek: [5] }
    assert.ok(isScheduledOn(h, '2026-12-18'))
    for (const d of ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-19', '2026-12-20']) {
      assert.equal(isScheduledOn(h, d), false)
    }
  })

  test('weekdays and weekend differ by locale', () => {
    assert.deepEqual(weekdaysFor('en'), [1, 2, 3, 4, 5])
    assert.deepEqual(weekendFor('en'), [0, 6])
    assert.deepEqual(weekdaysFor('ar'), [0, 1, 2, 3, 4])
    assert.deepEqual(weekendFor('ar'), [5, 6])
  })

  test('the week starts on Sunday in en and Saturday in ar', () => {
    assert.equal(weekOrder('en')[0], 0)
    assert.equal(weekOrder('ar')[0], 6)
    assert.deepEqual([...weekOrder('ar')].sort(), [0, 1, 2, 3, 4, 5, 6])
  })

  test('scheduleKind recognises the preset options per locale', () => {
    assert.equal(scheduleKind([0, 1, 2, 3, 4, 5, 6], 'en'), 'everyDay')
    assert.equal(scheduleKind([1, 2, 3, 4, 5], 'en'), 'weekdays')
    assert.equal(scheduleKind([1, 2, 3, 4, 5], 'ar'), 'custom')
    assert.equal(scheduleKind([5, 6], 'ar'), 'weekend')
    assert.equal(scheduleKind([6, 5], 'ar'), 'weekend') // order-insensitive
    assert.ok(sameDays(daysForKind('weekend', 'en'), [6, 0]))
  })
})

describe('current streak', () => {
  // Mon / Wed / Fri habit started Monday 2026-12-14 (the §7.10 example).
  const mwf: Span = { daysOfWeek: [1, 3, 5], startDate: '2026-12-14' }
  const done = set('2026-12-14', '2026-12-16')

  test('an incomplete today does not break a streak', () => {
    assert.equal(currentStreak(mwf, done, '2026-12-18'), 2) // Friday morning
  })

  test('a missed scheduled day resets it once the day has ended', () => {
    assert.equal(currentStreak(mwf, done, '2026-12-19'), 0) // Friday ended undone
  })

  test('unscheduled days do not break it', () => {
    assert.equal(currentStreak(mwf, done, '2026-12-17'), 2) // Thursday: nothing due
    assert.equal(currentStreak(mwf, done, '2026-12-15'), 1) // Tuesday: only Monday elapsed
  })

  test('completing today counts it', () => {
    const withToday = set('2026-12-14', '2026-12-16', '2026-12-18')
    assert.equal(currentStreak(mwf, withToday, '2026-12-18'), 3)
  })

  test('a brand-new habit starts at zero', () => {
    assert.equal(currentStreak(daily('2026-12-15'), set(), '2026-12-15'), 0)
  })

  test('a Friday-only habit builds a weekly streak', () => {
    const fri: Span = { daysOfWeek: [5], startDate: '2026-11-20' }
    const fridays = set('2026-11-27', '2026-12-04', '2026-12-11', '2026-12-18')
    assert.equal(currentStreak(fri, fridays, '2026-12-18'), 4)
    assert.equal(currentStreak(fri, fridays, '2026-12-20'), 4) // weekend: nothing newly missed
  })

  test('days before startDate are not misses', () => {
    const h = daily('2026-12-10')
    const all = set('2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15')
    assert.equal(currentStreak(h, all, '2026-12-15'), 6)
  })

  test('an archived habit stops at its archive date', () => {
    const h = daily('2026-12-01', { archivedOn: '2026-12-05' })
    const done5 = set('2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05')
    assert.equal(currentStreak(h, done5, '2026-12-15'), 4) // the days since don't count against it
    assert.equal(longestStreak(h, done5, '2026-12-15'), 4)
  })
})

describe('longest streak', () => {
  test('finds the best run across a miss', () => {
    const h = daily('2026-12-01')
    const done = set(
      ...['01', '02', '03', '04', '05'].map((d) => `2026-12-${d}`), // run of 5
      ...['07', '08'].map((d) => `2026-12-${d}`), // 06 missed, then 2
    )
    assert.equal(longestStreak(h, done, '2026-12-08'), 5)
    assert.equal(currentStreak(h, done, '2026-12-08'), 2)
  })

  test('is never smaller than the current streak', () => {
    const h = daily('2026-11-01')
    const done = set(...Array.from({ length: 20 }, (_, i) => addDays('2026-11-20', i)))
    for (const today of ['2026-12-05', '2026-12-09', '2026-12-10', '2026-12-15']) {
      assert.ok(longestStreak(h, done, today) >= currentStreak(h, done, today))
    }
  })

  test('is zero with no completions', () => {
    assert.equal(longestStreak(daily('2026-12-01'), set(), '2026-12-15'), 0)
  })

  test('an incomplete today does not end the run', () => {
    const h = daily('2026-12-01')
    const done = set('2026-12-01', '2026-12-02', '2026-12-03')
    assert.equal(longestStreak(h, done, '2026-12-04'), 3)
  })
})

describe('thirty-day completion rate', () => {
  test('excludes dates before startDate', () => {
    const h = daily('2026-12-10')
    const all = set('2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15')
    assert.deepEqual(completionRate30(h, all, '2026-12-15'), { done: 6, elapsed: 6, rate: 1 })
  })

  test('excludes an incomplete today but includes a completed one', () => {
    const h = daily('2026-12-01')
    const done = set('2026-12-01', '2026-12-02')
    assert.deepEqual(completionRate30(h, done, '2026-12-03'), { done: 2, elapsed: 2, rate: 1 })
    assert.deepEqual(completionRate30(h, set('2026-12-02', '2026-12-03'), '2026-12-03'), {
      done: 2,
      elapsed: 3,
      rate: 2 / 3,
    })
  })

  test('shows no rate (not 0%) when nothing has elapsed', () => {
    assert.equal(completionRate30(daily('2026-12-15'), set(), '2026-12-15').rate, null)
    // Friday-only habit created on a Tuesday: no scheduled day has happened yet.
    assert.equal(completionRate30({ daysOfWeek: [5], startDate: '2026-12-15' }, set(), '2026-12-16').rate, null)
  })

  test('looks at the last 30 days only', () => {
    const h = daily('2026-01-01')
    const r = completionRate30(h, set(), '2026-12-15')
    assert.equal(r.elapsed, 29) // 30 days minus the incomplete today
    assert.equal(r.rate, 0)
  })

  test('ignores dates after the archive date', () => {
    const h = daily('2026-12-01', { archivedOn: '2026-12-05' })
    const done = set('2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05')
    assert.deepEqual(completionRate30(h, done, '2026-12-15'), { done: 5, elapsed: 5, rate: 1 })
  })
})

describe('ordering', () => {
  test('reminder time first, then no reminder, then oldest', () => {
    const items = [
      { id: 'none-new', reminderTime: null, createdAt: '2026-12-02' },
      { id: 'late', reminderTime: '21:00', createdAt: '2026-12-01' },
      { id: 'none-old', reminderTime: null, createdAt: '2026-12-01' },
      { id: 'early', reminderTime: '05:30', createdAt: '2026-12-03' },
      { id: 'early-older', reminderTime: '05:30', createdAt: '2026-12-01' },
    ]
    assert.deepEqual(
      items.sort(compareForToday).map((i) => i.id),
      ['early-older', 'early', 'late', 'none-old', 'none-new'],
    )
  })
})

describe('due today', () => {
  const habit = (id: string, extra: object = {}) => ({
    id,
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    startDate: '2026-12-01',
    archivedAt: null,
    reminderTime: null,
    createdAt: '2026-12-01',
    ...extra,
  })
  const due = (...habits: ReturnType<typeof habit>[]) => dueOn(habits, '2026-12-16').map((h) => h.id)

  test('an archived habit stops occurring', () => {
    assert.deepEqual(due(habit('a'), habit('gone', { archivedAt: '2026-12-10T00:00:00.000Z' })), ['a'])
  })

  test('leaves out unscheduled and not-yet-started habits, and orders the rest', () => {
    assert.deepEqual(
      due(
        habit('later', { createdAt: '2026-12-02' }),
        habit('friday', { daysOfWeek: [5] }),
        habit('future', { startDate: '2026-12-17' }),
        habit('reminded', { reminderTime: '07:00' }),
        habit('older'),
      ),
      ['reminded', 'older', 'later'],
    )
  })
})

describe('validation', () => {
  const ok = { title: 'Read', daysOfWeek: [1], reminderTime: null }

  test('accepts a valid habit', () => {
    assert.equal(validateHabitInput(ok), null)
    assert.equal(validateHabitInput({ ...ok, reminderTime: '07:30' }), null)
  })

  test('rejects empty, whitespace-only and over-long titles', () => {
    assert.equal(validateHabitInput({ ...ok, title: '' }), 'title')
    assert.equal(validateHabitInput({ ...ok, title: '   ' }), 'title')
    assert.equal(validateHabitInput({ ...ok, title: 'x'.repeat(81) }), 'title')
    assert.equal(validateHabitInput({ ...ok, title: 'x'.repeat(80) }), null)
  })

  test('requires at least one valid weekday', () => {
    assert.equal(validateHabitInput({ ...ok, daysOfWeek: [] }), 'days')
    assert.equal(validateHabitInput({ ...ok, daysOfWeek: [7] }), 'days')
  })

  test('rejects a malformed reminder time', () => {
    assert.equal(validateHabitInput({ ...ok, reminderTime: '7:30' }), 'reminder')
    assert.equal(validateHabitInput({ ...ok, reminderTime: '24:00' }), 'reminder')
  })
})

describe('editing a schedule (SPECS §14: future due dates use the new schedule)', () => {
  // Mon 2026-11-16 … Mon 2026-12-14, every Monday–Friday done. Today is Tuesday 2026-12-15.
  const MON_FRI = [1, 2, 3, 4, 5]
  const completedWeekdays = (from: string, to: string, days: readonly number[]) => {
    const dates = new Set<string>()
    for (let d = from; d <= to; d = addDays(d, 1)) if (days.includes(weekdayOf(d))) dates.add(d)
    return dates
  }

  test('adding a day does not turn earlier occurrences into misses', () => {
    const done = completedWeekdays('2026-11-16', '2026-12-14', MON_FRI) // 21 completions
    const earlier = withScheduleChange([], {
      startDate: '2026-11-16',
      oldDays: MON_FRI,
      newDays: [1, 2, 3, 4, 5, 6],
      effectiveFrom: '2026-12-15',
    })
    const edited: Span = { daysOfWeek: [1, 2, 3, 4, 5, 6], earlierSchedules: earlier, startDate: '2026-11-16' }
    assert.equal(currentStreak(edited, done, '2026-12-15'), 21)
    assert.equal(longestStreak(edited, done, '2026-12-15'), 21)
    assert.deepEqual(completionRate30(edited, done, '2026-12-15'), { done: 21, elapsed: 21, rate: 1 })

    // Control: without the history the four earlier Saturdays would count as misses.
    const retroactive: Span = { daysOfWeek: [1, 2, 3, 4, 5, 6], startDate: '2026-11-16' }
    assert.equal(currentStreak(retroactive, done, '2026-12-15'), 1)
  })

  test('removing a day keeps the completions on it counting', () => {
    // Friday-only: done on four Fridays, then moved to Monday–Thursday on Wednesday 2026-12-16.
    const done = set('2026-11-20', '2026-11-27', '2026-12-04', '2026-12-11')
    const earlier = withScheduleChange([], {
      startDate: '2026-11-20',
      oldDays: [5],
      newDays: [1, 2, 3, 4],
      effectiveFrom: '2026-12-16',
    })
    const edited: Span = { daysOfWeek: [1, 2, 3, 4], earlierSchedules: earlier, startDate: '2026-11-20' }
    assert.equal(currentStreak(edited, done, '2026-12-16'), 4)
    assert.equal(longestStreak(edited, done, '2026-12-16'), 4)

    // Completing the first occurrence under the new schedule extends it.
    assert.equal(currentStreak(edited, set(...done, '2026-12-16'), '2026-12-16'), 5)
    // Missing one under the new schedule still resets it, once that day has ended.
    assert.equal(currentStreak(edited, done, '2026-12-17'), 0)

    // Control: judged retroactively, none of those Fridays count and Monday/Tuesday are misses.
    const retroactive: Span = { daysOfWeek: [1, 2, 3, 4], startDate: '2026-11-20' }
    assert.equal(currentStreak(retroactive, done, '2026-12-16'), 0)
  })

  test('daysOn returns the schedule that applied on each date', () => {
    const habit = {
      daysOfWeek: [1, 3],
      earlierSchedules: [
        { until: '2026-12-01', daysOfWeek: [5] },
        { until: '2026-12-10', daysOfWeek: [0, 6] },
      ],
    }
    assert.deepEqual(daysOn(habit, '2026-11-01'), [5])
    assert.deepEqual(daysOn(habit, '2026-12-01'), [5]) // `until` is inclusive
    assert.deepEqual(daysOn(habit, '2026-12-02'), [0, 6])
    assert.deepEqual(daysOn(habit, '2026-12-10'), [0, 6])
    assert.deepEqual(daysOn(habit, '2026-12-11'), [1, 3])
    assert.equal(isScheduledOn(habit, '2026-12-13'), false) // Sunday, but that schedule ended on the 10th
    assert.equal(isScheduledOn(habit, '2026-12-14'), true) // Monday, current schedule
  })

  test('a habit that was never edited behaves as before', () => {
    assert.deepEqual(daysOn({ daysOfWeek: [2] }, '2026-12-01'), [2])
    assert.deepEqual(daysOn({ daysOfWeek: [2], earlierSchedules: [] }, '2026-12-01'), [2])
  })

  describe('withScheduleChange', () => {
    const base = { startDate: '2026-11-01', oldDays: [1, 3, 5], newDays: [2, 4], effectiveFrom: '2026-12-15' }

    test('records the old days up to the day before the edit', () => {
      assert.deepEqual(withScheduleChange([], base), [{ until: '2026-12-14', daysOfWeek: [1, 3, 5] }])
    })

    test('does nothing when the days are the same, however they are ordered', () => {
      assert.deepEqual(withScheduleChange([], { ...base, newDays: [5, 3, 1] }), [])
    })

    test('does nothing when the habit did not exist on any earlier date', () => {
      assert.deepEqual(withScheduleChange([], { ...base, startDate: '2026-12-15' }), [])
    })

    test('a second edit on the same day replaces the first result, not the history', () => {
      const first = withScheduleChange([], base)
      const second = withScheduleChange(first, { ...base, oldDays: [2, 4], newDays: [6] })
      assert.deepEqual(second, first)
    })

    test('edits on different days build an ordered history', () => {
      const first = withScheduleChange([], base)
      const second = withScheduleChange(first, { ...base, oldDays: [2, 4], newDays: [6], effectiveFrom: '2026-12-20' })
      assert.deepEqual(second, [
        { until: '2026-12-14', daysOfWeek: [1, 3, 5] },
        { until: '2026-12-19', daysOfWeek: [2, 4] },
      ])
    })

    test('an edit that lands on an earlier date (timezone moved west) keeps the order valid', () => {
      const first = withScheduleChange([], base) // until 2026-12-14
      const second = withScheduleChange(first, { ...base, oldDays: [2, 4], newDays: [6], effectiveFrom: '2026-12-14' })
      assert.deepEqual(second, first)
    })

    test('stores the old days sorted and de-duplicated, and does not mutate its input', () => {
      const earlier = [{ until: '2026-11-10', daysOfWeek: [0] }]
      const next = withScheduleChange(earlier, { ...base, oldDays: [5, 1, 3, 1] })
      assert.deepEqual(next.at(-1), { until: '2026-12-14', daysOfWeek: [1, 3, 5] })
      assert.equal(earlier.length, 1)
    })
  })
})
