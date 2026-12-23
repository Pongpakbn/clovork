"use client"

import { useEffect, useRef } from "react"

const FOCUSABLE = [
  "a[href]",
  "button:not([disabled])",
  "textarea:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(", ")

/** Another dialog was opened on top of this one and has the focus: Tab and Escape belong to it. */
export function isFocusInOtherDialog(dialog: HTMLElement | null): boolean {
  const focused = document.activeElement?.closest('[role="dialog"]')
  return !!focused && focused !== dialog
}

/**
 * Minimal focus management for hand-rolled modal overlays that declare
 * `aria-modal="true"` (FocusMode, Onboarding): focus the dialog on open,
 * keep Tab cycling inside it while open, and restore focus to the trigger on
 * close. Declaring aria-modal without this asserts modality the screen reader
 * trusts but the implementation doesn't enforce — a WCAG 2.4.3 violation.
 * For new dialogs prefer the Radix Dialog primitive, which does all of this.
 *
 * Attach the returned ref to the dialog container (give it tabIndex={-1} so
 * it can receive focus when it has no focusable children).
 *
 * `focusContainer` puts initial focus on the container instead of its first
 * control — for overlays driven by global keyboard shortcuts, where a focused
 * first button would swallow Space (Focus Mode's first button is "Exit").
 */
export function useModalA11y(open: boolean, { focusContainer = false }: { focusContainer?: boolean } = {}) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const previouslyFocusedRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!open) return
    previouslyFocusedRef.current = document.activeElement as HTMLElement | null

    // Initial focus: first focusable element, else the container itself
    const first = focusContainer ? null : dialogRef.current?.querySelector<HTMLElement>(FOCUSABLE)
    ;(first ?? dialogRef.current)?.focus()

    // Capture phase so the trap wins over any other Tab handling
    const handleKeyDown = (e: KeyboardEvent) => {
      const dialog = dialogRef.current
      if (e.key !== "Tab" || !dialog || isFocusInOtherDialog(dialog)) return
      const focusables = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE))
        .filter(el => el.offsetParent !== null)
      if (focusables.length === 0) {
        e.preventDefault()
        dialog.focus()
        return
      }
      const firstEl = focusables[0]
      const lastEl = focusables[focusables.length - 1]
      const active = document.activeElement
      const inside = dialog.contains(active)
      if (e.shiftKey) {
        if (active === firstEl || !inside) {
          e.preventDefault()
          lastEl.focus()
        }
      } else if (active === lastEl || !inside) {
        e.preventDefault()
        firstEl.focus()
      }
    }
    document.addEventListener("keydown", handleKeyDown, true)
    return () => {
      document.removeEventListener("keydown", handleKeyDown, true)
      // Restore focus so keyboard users aren't dropped at <body> on close
      previouslyFocusedRef.current?.focus?.()
    }
  }, [open, focusContainer])

  return dialogRef
}
