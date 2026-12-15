'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

import { LanguageSwitch } from '@/components/language-switch'
import { PresetCheckCard } from '@/components/preset-card'
import { TimezoneSelect } from '@/components/timezone-select'
import { Button, PageSkeleton } from '@/components/ui'
import { PRESETS, presetTitle } from '@/lib/habits/presets'
import { useI18n } from '@/lib/i18n'
import { finishOnboarding, useAppData, type AppData } from '@/lib/store/habit-store'

export function OnboardingView() {
  const data = useAppData()
  return data ? <OnboardingContent data={data} /> : <PageSkeleton />
}

function OnboardingContent({ data }: { data: AppData }) {
  const { t, locale } = useI18n()
  const router = useRouter()
  const [timezone, setTimezone] = useState(data.profile.timezone)
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())

  // Onboarding is shown once (SPECS §15). Finishing it flips this flag too, which is what
  // carries the user on to Today.
  const done = data.profile.onboardingCompleted
  useEffect(() => {
    if (done) router.replace('/today')
  }, [done, router])

  if (done) return <PageSkeleton />

  function toggle(slug: string, checked: boolean) {
    const next = new Set(selected)
    if (checked) next.add(slug)
    else next.delete(slug)
    setSelected(next)
  }

  function submit() {
    // Titles are copied in the active locale and owned by the habit from here on (SPECS §7.6).
    finishOnboarding(
      timezone,
      PRESETS.filter((p) => selected.has(p.slug)).map((p) => ({
        presetSlug: p.slug,
        title: presetTitle(p, locale),
        daysOfWeek: p.daysOfWeek,
        reminderTime: null,
      })),
    )
  }

  return (
    <div className="mx-auto min-h-dvh max-w-xl px-4 py-10">
      <header className="mb-8">
        <p className="mb-2 font-semibold tracking-tight text-primary">{t('app.name')}</p>
        <h1 className="text-2xl font-semibold tracking-tight">{t('onboarding.title')}</h1>
        <p className="mt-1 text-muted">{t('onboarding.subtitle')}</p>
      </header>

      {/* One screen, three sections, one Continue button: no wizard, no back (SPECS §7.2). */}
      <div className="space-y-8">
        <section aria-labelledby="ob-language">
          <h2 id="ob-language" className="mb-3 font-medium">
            {t('onboarding.language')}
          </h2>
          <LanguageSwitch />
        </section>

        <section aria-labelledby="ob-timezone">
          <h2 id="ob-timezone" className="mb-3 font-medium">
            {t('onboarding.timezone')}
          </h2>
          <TimezoneSelect value={timezone} onChange={setTimezone} />
        </section>

        <section aria-labelledby="ob-habits">
          <h2 id="ob-habits" className="font-medium">
            {t('onboarding.habits')}
          </h2>
          <p className="mb-3 mt-0.5 text-sm text-muted">{t('onboarding.habitsHint')}</p>
          <ul className="space-y-3">
            {PRESETS.map((preset) => (
              <li key={preset.slug}>
                <PresetCheckCard
                  preset={preset}
                  checked={selected.has(preset.slug)}
                  onChange={(checked) => toggle(preset.slug, checked)}
                />
              </li>
            ))}
          </ul>
        </section>

        <Button onClick={submit} className="w-full">
          {t('onboarding.continue')}
        </Button>
      </div>
    </div>
  )
}
