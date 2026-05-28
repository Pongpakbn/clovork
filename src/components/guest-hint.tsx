"use client"

import { useState, useEffect, useCallback } from "react"

const DISMISSED_KEY = "poromodo_guest_hint_dismissed"

export function GuestHint() {
  const [visible, setVisible] = useState(false)

  const dismiss = useCallback(() => {
    setVisible(false)
    localStorage.setItem(DISMISSED_KEY, "true")
  }, [])

  useEffect(() => {
    if (typeof window === "undefined") return
    if (localStorage.getItem(DISMISSED_KEY) === "true") return
    if (localStorage.getItem("poromodo_guest_sessions")) return

    const showTimer = setTimeout(() => setVisible(true), 1500)
    const hideTimer = setTimeout(() => dismiss(), 16500)
    return () => { clearTimeout(showTimer); clearTimeout(hideTimer) }
  }, [dismiss])

  if (!visible) return null

  return (
    <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 animate-in fade-in slide-in-from-bottom-2 duration-500">
      <div className="bg-background/95 backdrop-blur border border-border rounded-xl px-4 py-3 shadow-lg max-w-xs text-center">
        <p className="text-sm text-foreground">
          Press <span className="font-semibold text-primary">Start</span> to begin your first focus session
        </p>
        <p className="text-xs text-muted-foreground mt-1">
          Your progress is saved locally &mdash; sign up anytime to sync
        </p>
        <button
          onClick={dismiss}
          className="text-xs text-muted-foreground hover:text-foreground mt-2 transition"
        >
          Got it
        </button>
      </div>
    </div>
  )
}
