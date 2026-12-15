import type { Metadata } from 'next'

import { EditHabitView } from './edit-habit-view'

export const metadata: Metadata = { title: 'Edit habit' }

export default function EditHabitPage() {
  return <EditHabitView />
}
