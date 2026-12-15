'use client'

import { useMemo } from 'react'

import { FlameIcon } from '@/components/icons'
import { PageHeader, PageSkeleton } from '@/components/ui'
import { habitStats, indexCompletions } from '@/lib/habits/derive'
import type { Habit } from '@/lib/habits/types'
import { useI18n } from '@/lib/i18n'
import { useAppData, type AppData } from '@/lib/store/habit-store'

export function StatsView() {
  const data = useAppData()
  return data ? <StatsContent data={data} /> : <PageSkeleton />
}

function StatsContent({ data }: { data: AppData }) {
  const { habits, completions, profile, today } = data
  const { t } = useI18n()

  const rows = useMemo(() => {
    const byHabit = indexCompletions(completions)
    const withStats = (h: Habit) => ({ habit: h, ...habitStats(h, byHabit, today, profile.timezone) })
    const byAge = (a: Habit, b: Habit) => a.createdAt.localeCompare(b.createdAt)
    return {
      active: habits.filter((h) => !h.archivedAt).sort(byAge).map(withStats),
      archived: habits.filter((h) => h.archivedAt).sort(byAge).map(withStats),
    }
  }, [habits, completions, today, profile.timezone])

  return (
    <>
      <PageHeader title={t('stats.title')} />

      {habits.length === 0 && (
        <p className="rounded-lg border border-dashed border-border p-8 text-center text-muted">
          {t('stats.empty')}
        </p>
      )}

      {/* Active habits first, archived beneath (SPECS §7.10). */}
      <ul className="space-y-3">
        {rows.active.map((row) => (
          <StatCard key={row.habit.id} {...row} />
        ))}
      </ul>

      {rows.archived.length > 0 && (
        <section className="mt-8" aria-labelledby="archived-stats">
          <h2 id="archived-stats" className="mb-3 font-medium text-muted">
            {t('stats.archivedHeading')}
          </h2>
          <ul className="space-y-3">
            {rows.archived.map((row) => (
              <StatCard key={row.habit.id} {...row} />
            ))}
          </ul>
        </section>
      )}
    </>
  )
}

function StatCard({ habit, current, longest }: { habit: Habit; current: number; longest: number }) {
  const { t, fmt } = useI18n()

  return (
    <li className="rounded-lg border border-border bg-surface p-4 shadow-card">
      <h3 dir="auto" className="break-words font-medium">
        {habit.title}
      </h3>
      <dl className="mt-3 grid grid-cols-2 gap-3">
        <Stat label={t('stats.current')} value={fmt.number(current)} highlight={current > 0} />
        <Stat label={t('stats.longest')} value={fmt.number(longest)} highlight={longest > 0} />
      </dl>
    </li>
  )
}

function Stat({ label, value, highlight }: { label: string; value: string; highlight: boolean }) {
  return (
    <div className="rounded-md bg-surface-2 p-3">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-1 flex items-center gap-1.5 text-2xl font-semibold tabular-nums">
        <FlameIcon className={`size-5 ${highlight ? 'text-accent-fg' : 'text-muted'}`} />
        {value}
      </dd>
    </div>
  )
}
