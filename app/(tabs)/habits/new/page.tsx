import type { Metadata } from 'next'

import { NewHabitView } from './new-habit-view'

export const metadata: Metadata = { title: 'Add habit' }

export default function NewHabitPage() {
  return <NewHabitView />
}
