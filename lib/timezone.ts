/** The browser's IANA timezone. Browser-only: never call it during render on the server. */
export function browserTimezone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
}
