"use client"

import { useEffect, useRef } from "react"

interface ShortcutHandlers {
  onStart?: () => void
  onReset?: () => void
  onSkip?: () => void
  onToggleFullscreen?: () => void
  onToggleMute?: () => void
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true
  if (target.isContentEditable) return true
  return false
}

// Interactive elements handle their own Space/Enter activation — the global
// shortcut must not steal it.
function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  if (tag === "BUTTON" || tag === "A" || tag === "SUMMARY") return true
  return target.getAttribute("role") === "button"
}

// Overlays and composite widgets own the keyboard while they're open: the
// settings sheet is non-modal (modal={false}) so it stays interactive, and
// Radix slider thumbs take focus during arrow-key adjustment — a global
// single-letter shortcut firing "behind" them is never what the user meant.
// Focus Mode is a dialog too, but it IS the timer — it opts back in with
// data-allow-shortcuts.
function isInOverlayTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return !!target.closest(
    '[role="dialog"]:not([data-allow-shortcuts]), [role="slider"], [data-radix-popper-content-wrapper]'
  )
}

export function useKeyboardShortcuts(handlers: ShortcutHandlers) {
  const handlersRef = useRef(handlers)
  useEffect(() => { handlersRef.current = handlers }, [handlers])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isEditableTarget(e.target)) return
      if (isInOverlayTarget(e.target)) return
      // Never hijack browser/OS combos (Ctrl+R reload, Cmd+F find, Alt+…)
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const h = handlersRef.current

      // Match the PHYSICAL key (e.code) as well as e.key: on non-Latin
      // layouts such as Thai Kedmanee, pressing the R/S/F keys types Thai
      // characters, so e.key alone never matches and the shortcut dies the
      // moment the user switches input language. e.key keeps Dvorak/AZERTY
      // working, where the letter lives on a different physical key.
      const key = e.key.toLowerCase()
      const matches = (keyName: string, codeName: string) =>
        key === keyName || e.code === codeName

      if (matches(" ", "Space")) {
        if (isInteractiveTarget(e.target)) return
        e.preventDefault()
        h.onStart?.()
      } else if (matches("r", "KeyR")) {
        e.preventDefault()
        h.onReset?.()
      } else if (matches("s", "KeyS")) {
        e.preventDefault()
        h.onSkip?.()
      } else if (matches("f", "KeyF")) {
        e.preventDefault()
        h.onToggleFullscreen?.()
      } else if (matches("m", "KeyM")) {
        e.preventDefault()
        h.onToggleMute?.()
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [])
}
