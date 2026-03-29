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
    const isTimerPage = pathname === "/timer"

    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if typing in input/textarea
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return
      }

      if (!isTimerPage) return

      switch (e.code) {
        case "Space":
          e.preventDefault()
          if (handlers.onStart) handlers.onStart()
          if (handlers.onPause) handlers.onPause()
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
