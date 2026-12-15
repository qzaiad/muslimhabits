'use client'

import { useRouter } from 'next/navigation'
import { useEffect, type ReactNode } from 'react'

import { PageSkeleton } from '@/components/ui'
import { useHabits } from '@/lib/store/habit-store'

/**
 * Sends users who haven't onboarded to /onboarding (SPECS §7.1).
 *
 * `children` are always rendered — Next validates every segment for instant
 * navigation and complains if one is dropped from the tree. They are only hidden
 * while the redirect happens, so an empty Today never flashes first. Each screen
 * shows its own skeleton while the browser-only data is loading.
 */
export function DataGate({ children }: { children: ReactNode }) {
  const data = useHabits()
  const router = useRouter()

  const needsOnboarding = data.status === 'ready' && !data.profile.onboardingCompleted
  useEffect(() => {
    if (needsOnboarding) router.replace('/onboarding')
  }, [needsOnboarding, router])

  return (
    <>
      {needsOnboarding && <PageSkeleton />}
      <div hidden={needsOnboarding}>{children}</div>
    </>
  )
}
