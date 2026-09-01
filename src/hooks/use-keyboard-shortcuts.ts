"use client"

import { useEffect, useRef } from "react"

interface ShortcutHandlers {
  onStart?: () => void
  onReset?: () => void
  onSkip?: () => void
  onToggleFullscreen?: () => void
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

export function useKeyboardShortcuts(handlers: ShortcutHandlers) {
  const handlersRef = useRef(handlers)
  useEffect(() => { handlersRef.current = handlers }, [handlers])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isEditableTarget(e.target)) return
      // Never hijack browser/OS combos (Ctrl+R reload, Cmd+F find, Alt+…)
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const h = handlersRef.current

      switch (e.key.toLowerCase()) {
        case " ":
          if (isInteractiveTarget(e.target)) return
          e.preventDefault()
          h.onStart?.()
          break
        case "r":
          e.preventDefault()
          h.onReset?.()
          break
        case "s":
          e.preventDefault()
          h.onSkip?.()
          break
        case "f":
          e.preventDefault()
          h.onToggleFullscreen?.()
          break
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [])
}
