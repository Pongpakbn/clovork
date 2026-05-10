"use client"

import { useEffect } from "react"
import { usePathname } from "next/navigation"
import { triggerQuickCapture } from "@/components/kanban/quick-capture"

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
      // Ignore if typing in input/textarea
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        // Still handle Ctrl+Shift+N in input fields
        if (e.ctrlKey && e.shiftKey && e.key === "N") {
          e.preventDefault()
          triggerQuickCapture()
        }
        return
      }

      const isTimerPage = pathname === "/timer"

      // Global shortcut: Ctrl+Shift+N for quick capture
      if (e.ctrlKey && e.shiftKey && e.key === "N") {
        e.preventDefault()
        triggerQuickCapture()
        return
      }

      // Timer shortcuts work everywhere since TimerDashboard is always rendered
      // But skip if a sheet dialog is open (e.g. task dialog in board)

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
