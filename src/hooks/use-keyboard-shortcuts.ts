"use client"

import { useEffect } from "react"
import { usePathname } from "next/navigation"

interface ShortcutHandlers {
  onStart?: () => void
  onPause?: () => void
  onReset?: () => void
  onSkip?: () => void
  onToggleFocus?: () => void
  onToggleMute?: () => void
}

export function useKeyboardShortcuts(handlers: ShortcutHandlers) {
  const pathname = usePathname()

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) return

      switch (e.code) {
        case "Space":
          e.preventDefault()
          handlers.onStart?.()
          break
        case "KeyR":
          e.preventDefault()
          handlers.onReset?.()
          break
        case "KeyS":
          e.preventDefault()
          handlers.onSkip?.()
          break
        case "KeyF":
          e.preventDefault()
          handlers.onToggleFocus?.()
          break
        case "KeyM":
          e.preventDefault()
          handlers.onToggleMute?.()
          break
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [pathname, handlers])
}
