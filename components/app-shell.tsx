'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Suspense, type ComponentType, type ReactNode, type SVGProps } from 'react'

import { HabitsIcon, SettingsIcon, StatsIcon, TodayIcon } from '@/components/icons'
import { useI18n, type MessageKey } from '@/lib/i18n'

type NavEntry = {
  href: string
  label: MessageKey
  Icon: ComponentType<SVGProps<SVGSVGElement>>
}

const NAV: NavEntry[] = [
  { href: '/today', label: 'nav.today', Icon: TodayIcon },
  { href: '/habits', label: 'nav.habits', Icon: HabitsIcon },
  { href: '/stats', label: 'nav.stats', Icon: StatsIcon },
  { href: '/settings', label: 'nav.settings', Icon: SettingsIcon },
]

type ItemProps = { href: string; label: string; Icon: NavEntry['Icon']; layout: 'side' | 'tab' }

function NavItem({ href, label, Icon, layout, active }: ItemProps & { active: boolean }) {
  const className =
    layout === 'side'
      ? `flex min-h-11 items-center gap-3 rounded-md px-3 font-medium transition-colors ${
          active ? 'bg-primary-soft text-primary-soft-fg' : 'text-muted hover:bg-surface-2 hover:text-fg'
        }`
      : `flex min-h-14 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium ${
          active ? 'text-primary' : 'text-muted'
        }`
  return (
    <Link href={href} aria-current={active ? 'page' : undefined} className={className}>
      <Icon className="size-5" />
      <span>{label}</span>
    </Link>
  )
}

/** Reads the URL, which suspends on routes with dynamic params — hence the boundary around it. */
function ActiveNavItem(props: ItemProps) {
  const pathname = usePathname()
  const active = pathname === props.href || pathname.startsWith(`${props.href}/`)
  return <NavItem {...props} active={active} />
}

function NavLink(props: ItemProps) {
  return (
    <Suspense fallback={<NavItem {...props} active={false} />}>
      <ActiveNavItem {...props} />
    </Suspense>
  )
}

export function AppShell({ children }: { children: ReactNode }) {
  const { t } = useI18n()

  return (
    <div className="min-h-dvh">
      {/* Wide screens: a side nav, docked to the inline start (right in Arabic). */}
      <aside className="fixed inset-y-0 start-0 hidden w-60 flex-col gap-6 border-e border-border bg-surface p-4 md:flex">
        <p className="px-3 pt-2 text-lg font-semibold tracking-tight text-primary">{t('app.name')}</p>
        <nav aria-label={t('nav.label')} className="flex flex-col gap-1">
          {NAV.map(({ href, label, Icon }) => (
            <NavLink key={href} href={href} label={t(label)} Icon={Icon} layout="side" />
          ))}
        </nav>
      </aside>

      <main className="mx-auto w-full max-w-2xl px-4 pb-28 pt-6 md:ms-60 md:max-w-none md:px-8 md:pb-10 md:pt-10">
        <div className="mx-auto max-w-2xl">{children}</div>
      </main>

      {/* Narrow screens: a bottom tab bar. */}
      <nav
        aria-label={t('nav.label')}
        className="fixed inset-x-0 bottom-0 z-10 flex border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {NAV.map(({ href, label, Icon }) => (
          <NavLink key={href} href={href} label={t(label)} Icon={Icon} layout="tab" />
        ))}
      </nav>
    </div>
  )
}
