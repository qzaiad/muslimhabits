import type { Metadata, Viewport } from 'next'
import { Geist, Noto_Sans_Arabic } from 'next/font/google'

import { LocaleSync } from '@/components/locale-sync'
import { LOCALE_KEY } from '@/lib/i18n/constants'

import './globals.css'

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
})

const arabic = Noto_Sans_Arabic({
  variable: '--font-arabic',
  subsets: ['arabic'],
})

export const metadata: Metadata = {
  title: { default: 'MuslimHabits', template: '%s · MuslimHabits' },
  description: 'A bilingual habit tracker for Muslims.',
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f7f4ec' },
    { media: '(prefers-color-scheme: dark)', color: '#0d1411' },
  ],
}

// Runs while the HTML is parsed, before first paint, so Arabic users never see
// the page flip from LTR to RTL. The server can't know the locale: it lives in
// localStorage (SPECS §7.11), and reading cookies here would make the whole app dynamic.
const localeScript = `(function(){try{if(localStorage.getItem(${JSON.stringify(LOCALE_KEY)})==='ar'){var r=document.documentElement;r.lang='ar';r.dir='rtl'}}catch(e){}})()`

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="en"
      dir="ltr"
      suppressHydrationWarning
      className={`${geistSans.variable} ${arabic.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: localeScript }} />
      </head>
      <body className="min-h-dvh">
        <LocaleSync />
        {children}
      </body>
    </html>
  )
}
