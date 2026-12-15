'use client'

import { useEffect, useId, useLayoutEffect, useRef } from 'react'

import { Button } from '@/components/ui'

/**
 * A modal confirmation on the native <dialog>, which brings focus trapping,
 * Esc-to-close and the backdrop for free.
 *
 * Routes stay mounted while hidden (Cache Components' <Activity>), so the dialog
 * is also closed in a layout-effect cleanup — otherwise it would still be open
 * when the user navigates away and back.
 */
export function ConfirmDialog({
  open,
  title,
  detail,
  body,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}: {
  open: boolean
  title: string
  /** What the dialog is about, e.g. the habit's name. Shown exactly as stored. */
  detail?: string
  body: string
  confirmLabel: string
  cancelLabel: string
  onConfirm: () => void
  onCancel: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  useLayoutEffect(() => {
    const dialog = ref.current
    return () => dialog?.close()
  }, [])

  return (
    <dialog
      ref={ref}
      onClose={onCancel}
      aria-labelledby={titleId}
      className="w-[min(92vw,26rem)] rounded-lg border border-border bg-surface p-5 text-fg shadow-card"
    >
      <h2 id={titleId} className="text-lg font-semibold">
        {title}
      </h2>
      {detail && (
        <p dir="auto" className="mt-2 break-words font-medium">
          {detail}
        </p>
      )}
      <p className="mt-2 text-muted">{body}</p>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={onCancel}>
          {cancelLabel}
        </Button>
        <Button variant="danger" onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  )
}
