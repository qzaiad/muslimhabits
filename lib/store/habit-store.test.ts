import assert from 'node:assert/strict'
import * as nodeModule from 'node:module'
import { test } from 'node:test'

// The store is written for the bundler. Resolve its `@/…` and extensionless imports here,
// and put a fake in place of the browser Supabase client. (@types/node 20 lacks the hook.)
type Resolve = (specifier: string, context: { parentURL?: string }) => unknown
const { registerHooks } = nodeModule as unknown as {
  registerHooks(hooks: {
    resolve(specifier: string, context: { parentURL?: string }, next: Resolve): unknown
  }): void
}
const root = new URL('../../', import.meta.url)
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === '@/lib/supabase/client') {
      return { url: 'data:text/javascript,export const createClient = () => globalThis.fake', shortCircuit: true }
    }
    const url = specifier.startsWith('@/')
      ? new URL(specifier.slice(2), root)
      : specifier.startsWith('.') && context.parentURL?.startsWith(root.href) && !context.parentURL.includes('node_modules')
        ? new URL(specifier, context.parentURL)
        : null
    if (!url) return next(specifier, context)
    return next(/\.(ts|js|json)$/.test(url.pathname) ? url.href : `${url.href}.ts`, context)
  },
})

// ── The fake ───────────────────────────────────────────────────────────────

const DAY = 86_400_000
/** What the real Data API caps a response at. */
const MAX_ROWS = 1000

const db = {
  profile: { locale: 'en', timezone: 'UTC', onboarding_completed: false },
  completions: [] as { id: string; habit_id: string; occurrence_date: string; completed_at: string; timezone_at_completion: string }[],
  serverAhead: 0,
  failing: new Set<string>(),
  completionRequests: [] as { since: string | null; returned: number }[],
  onboardingCalls: [] as unknown[],
  completeError: null as string | null,
  /** Runs while a habit fetch is under way. */
  duringHabitFetch: null as null | (() => Promise<void>),
}

const completion = (id: string, at: number) => ({
  id,
  habit_id: 'h1',
  occurrence_date: new Date(at).toISOString().slice(0, 10),
  completed_at: new Date(at).toISOString(),
  timezone_at_completion: 'UTC',
})

const offline = { data: null, error: { message: 'offline' } }

class Query {
  table: string
  since: string | null = null
  from = 0
  to = Infinity
  patch: object | null = null
  constructor(table: string) {
    this.table = table
  }
  select() { return this }
  eq() { return this }
  order() { return this }
  single() { return this }
  gte(_column: string, value: string) {
    this.since = value
    return this
  }
  range(from: number, to: number) {
    this.from = from
    this.to = to
    return this
  }
  update(patch: object) {
    this.patch = patch
    return this
  }
  async run() {
    if (db.failing.has(this.table)) return offline
    if (this.patch) {
      Object.assign(db.profile, this.patch)
      return { data: null, error: null }
    }
    if (this.table === 'profiles') return { data: { ...db.profile }, error: null }
    if (this.table === 'user_habits') {
      const during = db.duringHabitFetch
      db.duringHabitFetch = null
      await during?.()
      return { data: [], error: null }
    }
    const matching = db.completions.filter((c) => !this.since || c.completed_at >= this.since)
    const data = matching.slice(this.from, Math.min(this.to + 1, this.from + MAX_ROWS))
    db.completionRequests.push({ since: this.since, returned: data.length })
    return { data, count: matching.length, error: null }
  }
  then(resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) {
    return this.run().then(resolve, reject)
  }
}

const fake = {
  auth: {
    getSession: async () => ({ data: { session: { user: { id: 'u1' } } }, error: null }),
  },
  from: (table: string) => new Query(table),
  async rpc(name: string, args?: Record<string, unknown>) {
    if (db.failing.has(name)) return offline
    if (name === 'server_now') return { data: new Date(Date.now() + db.serverAhead).toISOString(), error: null }
    if (name === 'finish_onboarding') {
      db.onboardingCalls.push(args)
      db.profile.onboarding_completed = true
      return { data: null, error: null }
    }
    if (db.completeError) return { data: null, error: { message: db.completeError } }
    const row = completion('new', Date.now() + db.serverAhead)
    db.completions.push(row)
    return { data: row, error: null }
  },
}

const html = { lang: 'en', dir: 'ltr' }
Object.assign(globalThis, { fake, document: { documentElement: html } })
const stored = new Map<string, string>()
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, value),
  },
})

// ── Tests (in order: they share the store's state) ─────────────────────────

const store: typeof import('./habit-store') = await import(new URL('lib/store/habit-store.ts', root).href)

function ready() {
  const view = store.getHabitsView()
  assert.equal(view.status, 'ready')
  return view as Extract<typeof view, { status: 'ready' }>
}

const start = Date.now() - 400 * DAY

test('the first load reads every page of history', async () => {
  db.completions = Array.from({ length: 2500 }, (_, i) => completion(`c${i}`, start + i * 3_600_000))
  await store.refresh()
  assert.equal(ready().completions.length, 2500)
  assert.deepEqual(db.completionRequests.map((r) => r.returned), [1000, 1000, 500])
})

test('a refetch asks only for newer completions, and keeps the list if there are none', async () => {
  const before = ready().completions
  db.completionRequests = []
  await store.refresh()
  assert.equal(ready().completions, before)
  assert.equal(db.completionRequests.length, 1)
  assert.ok(db.completionRequests[0].since)
  assert.ok(db.completionRequests[0].returned < 5)

  db.completions.push(completion('elsewhere', Date.now()))
  await store.refresh()
  assert.equal(ready().completions.length, 2501)
})

test("today follows the server's clock when the browser's is wrong", async () => {
  db.serverAhead = 3 * DAY
  await store.refresh()
  assert.equal(store.getToday(), new Date(Date.now() + 3 * DAY).toISOString().slice(0, 10))
  db.serverAhead = 0
  await store.refresh()
  assert.equal(store.getToday(), new Date().toISOString().slice(0, 10))
})

test('a completion dated differently from the screen resynchronises it', async () => {
  db.serverAhead = DAY // The server passed midnight since the clock was last read.
  const result = await store.completeHabit('h1')
  assert.ok(result.ok)
  await new Promise(setImmediate) // Let the fetch it started finish. Nothing here starts one.
  assert.equal(store.getToday(), result.ok && result.completion.occurrenceDate)
  db.serverAhead = 0
  await store.retryLoad()
})

test('complete_habit error codes are passed on', async () => {
  db.completeError = 'before_start'
  assert.deepEqual(await store.completeHabit('h1'), { ok: false, error: 'before_start' })
  db.completeError = 'TypeError: Failed to fetch'
  assert.deepEqual(await store.completeHabit('h1'), { ok: false, error: 'failed' })
  db.completeError = null
})

test('a write made during a refetch is not overwritten by it', async () => {
  db.duringHabitFetch = async () => {
    await store.updateProfile({ timezone: 'Asia/Riyadh' })
  }
  // The profile was read before the write, so that result has to be thrown away.
  await store.refresh()
  assert.equal(ready().profile.timezone, 'Asia/Riyadh')
})

test('a failed settings save is reverted', async () => {
  db.failing.add('profiles')
  assert.equal(await store.updateProfile({ timezone: 'Europe/London' }), false)
  assert.equal(ready().profile.timezone, 'Asia/Riyadh')
  db.failing.clear()
})

test('an Arabic profile switches the document to right-to-left', async () => {
  assert.equal(html.dir, 'ltr')
  db.profile.locale = 'ar'
  await store.refresh()
  assert.deepEqual(html, { lang: 'ar', dir: 'rtl' })
})

test('onboarding is one call, and succeeds even if the refetch after it fails', async (t) => {
  t.mock.method(console, 'error', () => {})
  assert.equal(ready().profile.onboardingCompleted, false)
  db.failing.add('user_habits')
  const habit = { presetSlug: 'kahf', title: ' Al-Kahf ', daysOfWeek: [5 as const], reminderTime: null }
  assert.equal(await store.finishOnboarding('Asia/Riyadh', 'ar', [habit]), true)
  assert.equal(ready().profile.onboardingCompleted, true)
  assert.deepEqual(db.onboardingCalls, [
    {
      p_timezone: 'Asia/Riyadh',
      p_locale: 'ar',
      p_habits: [{ title: 'Al-Kahf', days_of_week: [5], preset_slug: 'kahf' }],
    },
  ])
})
