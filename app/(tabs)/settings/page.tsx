import type { Metadata } from 'next'

import packageJson from '@/package.json'

import { SettingsView } from './settings-view'

export const metadata: Metadata = { title: 'Settings' }

export default function SettingsPage() {
  return <SettingsView version={packageJson.version} />
}
