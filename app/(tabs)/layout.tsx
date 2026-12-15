import type { ReactNode } from 'react'

import { AppShell } from '@/components/app-shell'
import { DataGate } from '@/components/data-gate'

// A route group: it wraps the four tab screens in the nav shell without
// adding a URL segment. /onboarding lives outside it, so it has no nav.
export default function TabsLayout({ children }: { children: ReactNode }) {
  return (
    <AppShell>
      <DataGate>{children}</DataGate>
    </AppShell>
  )
}
