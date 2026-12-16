'use client'

import type { ReactNode } from 'react'

import { LoadError } from '@/components/load-error'
import { useHabits } from '@/lib/store/habit-store'

/**
 * Replaces the screens with a retry when the data can't be loaded.
 *
 * `children` are always rendered — Next validates every segment for instant
 * navigation and complains if one is dropped from the tree. They are only hidden.
 * Each screen shows its own skeleton while the data is loading.
 */
export function DataGate({ children }: { children: ReactNode }) {
  const failed = useHabits().status === 'error'

  return (
    <>
      {failed && <LoadError />}
      <div hidden={failed}>{children}</div>
    </>
  )
}
