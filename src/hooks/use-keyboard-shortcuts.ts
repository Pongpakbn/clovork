"use client"

import { useEffect, useRef } from "react"

interface ShortcutHandlers {
  onStart?: () => void
  onPause?: () => void
  onReset?: () => void
  onSkip?: () => void
  onToggleFullscreen?: () => void
  onTogglePip?: () => void
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true
  if (target.isContentEditable) return true
  return false
}

export function useKeyboardShortcuts(handlers: ShortcutHandlers) {
  const handlersRef = useRef(handlers)
  useEffect(() => { handlersRef.current = handlers }, [handlers])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isEditableTarget(e.target)) return
      const h = handlersRef.current

      switch (e.key.toLowerCase()) {
        case " ":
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
        case "m":
          e.preventDefault()
          h.onTogglePip?.()
          break
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [])
}
