import { useSyncExternalStore } from 'react'

/**
 * Browser notification permission (SPECS §7.9). Only the permission *state* and
 * the explicit "Enable" request live here for now; the in-page reminder timers
 * come later.
 */
export type PermissionState = 'default' | 'granted' | 'denied' | 'unsupported'

const listeners = new Set<() => void>()

function read(): PermissionState {
  return typeof Notification === 'undefined' ? 'unsupported' : Notification.permission
}

function subscribe(onChange: () => void) {
  listeners.add(onChange)
  // The user can change this in browser settings and come back to the tab.
  window.addEventListener('focus', onChange)
  return () => {
    listeners.delete(onChange)
    window.removeEventListener('focus', onChange)
  }
}

/** The current permission, or null on the server where it can't be known. */
export function useNotificationPermission(): PermissionState | null {
  return useSyncExternalStore(subscribe, read, () => null)
}

/**
 * Asks the browser for permission. It only ever prompts from the "not requested" state:
 * a denied permission is never re-requested (SPECS §7.9). Call this from a click, never on load.
 */
export async function requestNotificationPermission(): Promise<void> {
  if (read() !== 'default') return
  await Notification.requestPermission()
  for (const listener of listeners) listener()
}
