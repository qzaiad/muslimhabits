import type { ReactNode } from 'react'

import { LanguageSwitch } from '@/components/language-switch'

// The signed-out screens. The language switch is here because these render before
// a profile can be read (SPECS §7.11).
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto min-h-dvh max-w-sm px-4 py-10">
      <p className="mb-6 font-semibold tracking-tight text-primary">MuslimHabits</p>
      {children}
      <div className="mt-10">
        <LanguageSwitch />
      </div>
    </main>
  )
}
