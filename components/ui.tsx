import { useId, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react'

// ── Button ─────────────────────────────────────────────────────────────────

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'
type Size = 'md' | 'sm'

const base =
  'inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors ' +
  'disabled:cursor-not-allowed disabled:opacity-50'

const variants: Record<Variant, string> = {
  primary: 'bg-primary text-primary-fg hover:bg-primary-hover',
  secondary: 'border border-border bg-surface text-fg hover:bg-surface-2',
  ghost: 'text-fg hover:bg-surface-2',
  danger: 'bg-danger text-canvas hover:opacity-90',
}

const sizes: Record<Size, string> = {
  md: 'min-h-11 px-4 text-base',
  sm: 'min-h-9 px-3 text-sm',
}

/** Class string for anything that should look like a button (a <button> or a <Link>). */
export function buttonClass({ variant = 'primary', size = 'md' }: { variant?: Variant; size?: Size } = {}) {
  return `${base} ${variants[variant]} ${sizes[size]}`
}

export function Button({
  variant,
  size,
  className = '',
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  return <button type={type} className={`${buttonClass({ variant, size })} ${className}`} {...rest} />
}

// ── Text field ─────────────────────────────────────────────────────────────

export const fieldClass =
  'min-h-11 w-full rounded-md border bg-surface px-3 text-base text-fg placeholder:text-muted ' +
  'aria-[invalid=true]:border-danger border-border'

/** A labelled input, with an optional hint under it. */
export function TextField({
  label,
  hint,
  ...input
}: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  const id = useId()
  const hintId = `${id}-hint`
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      <input id={id} aria-describedby={hint ? hintId : undefined} className={fieldClass} {...input} />
      {hint && (
        <p id={hintId} className="text-sm text-muted">
          {hint}
        </p>
      )}
    </div>
  )
}

// ── Progress bar ───────────────────────────────────────────────────────────

/** A thin bar. `value` is 0–1. It is decorative: always show the number beside it. */
export function ProgressBar({ value, className = '' }: { value: number; className?: string }) {
  const pct = Math.max(0, Math.min(1, value)) * 100
  return (
    <div aria-hidden="true" className={`h-2 overflow-hidden rounded-full bg-surface-2 ${className}`}>
      <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${pct}%` }} />
    </div>
  )
}

// ── Switch ─────────────────────────────────────────────────────────────────

export function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (next: boolean) => void
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-7 w-12 shrink-0 rounded-full border border-border transition-colors ${
        checked ? 'bg-primary' : 'bg-surface-2'
      }`}
    >
      <span
        aria-hidden="true"
        className={`absolute top-0.5 size-6 rounded-full bg-surface shadow transition-[inset-inline-start] ${
          checked ? 'start-[1.375rem]' : 'start-0.5'
        }`}
      />
    </button>
  )
}

// ── Skeletons ──────────────────────────────────────────────────────────────

/** Static, deterministic placeholder shown until the browser-only data is ready. */
export function PageSkeleton() {
  return (
    <div aria-busy="true" className="animate-pulse space-y-4">
      <div className="h-8 w-40 rounded-md bg-surface-2" />
      <div className="h-4 w-56 rounded-md bg-surface-2" />
      <div className="space-y-3 pt-2">
        <div className="h-20 rounded-lg bg-surface-2" />
        <div className="h-20 rounded-lg bg-surface-2" />
        <div className="h-20 rounded-lg bg-surface-2" />
      </div>
    </div>
  )
}

// ── Page header ────────────────────────────────────────────────────────────

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string
  subtitle?: ReactNode
  action?: ReactNode
}) {
  return (
    <header className="mb-6 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {subtitle && <div className="mt-1 text-muted">{subtitle}</div>}
      </div>
      {action}
    </header>
  )
}
