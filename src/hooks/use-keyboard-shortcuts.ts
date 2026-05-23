"use client"

import { useEffect } from "react"
import { usePathname } from "next/navigation"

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
  const pathname = usePathname()

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isEditableTarget(e.target)) return

      switch (e.key.toLowerCase()) {
        case " ":
          e.preventDefault()
          handlers.onStart?.()
          break
        case "r":
          e.preventDefault()
          handlers.onReset?.()
          break
        case "s":
          e.preventDefault()
          handlers.onSkip?.()
          break
        case "f":
          e.preventDefault()
          handlers.onToggleFullscreen?.()
          break
        case "m":
          e.preventDefault()
          handlers.onTogglePip?.()
          break
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [pathname, handlers])
}
