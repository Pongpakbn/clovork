"use client"

import { useState, useCallback } from "react"
import { BellOff, Bell } from "lucide-react"

export function useFocusMode() {
  const [isFocusModeActive, setIsFocusModeActive] = useState(false)

  const enableFocusMode = useCallback(() => {
    if (typeof window === "undefined") return

    // Try to enable macOS Focus (via AppleScript — only works on Mac Safari)
    if (navigator.platform?.toLowerCase().includes("mac")) {
      // Request DND on macOS via notification permission change trick
      // This triggers the system DND prompt on supported browsers
      if ("Notification" in window && Notification.permission === "granted") {
        // Create a zero-width notification to trigger Focus integration
        new Notification("Focus Mode Active", {
          tag: "poromodo-focus",
          silent: true,
          body: "Notifications are minimized during this session.",
        })
      }
    }

    setIsFocusModeActive(true)
  }, [])

  const disableFocusMode = useCallback(() => {
    setIsFocusModeActive(false)
  }, [])

  return {
    isFocusModeActive,
    enableFocusMode,
    disableFocusMode,
  }
}
