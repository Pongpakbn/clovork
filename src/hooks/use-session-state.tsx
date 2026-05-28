"use client"

import { createContext, useContext, useState, useCallback, type ReactNode } from "react"

const DISPLAY_STYLE_KEY = "poromodo_display_style"

function loadDisplayStyle(): "circle" | "flip" {
  if (typeof window === "undefined") return "circle"
  try {
    const stored = localStorage.getItem(DISPLAY_STYLE_KEY)
    if (stored === "flip" || stored === "circle") return stored
  } catch {}
  return "circle"
}

interface SessionState {
  displayStyle: "circle" | "flip"
  muted: boolean
  toggleDisplayStyle: () => void
  toggleMute: () => void
  setMuted: (m: boolean) => void
}

const SessionStateContext = createContext<SessionState | null>(null)

export function SessionStateProvider({ children }: { children: ReactNode }) {
  const [displayStyle, setDisplayStyle] = useState<"circle" | "flip">(loadDisplayStyle)
  const [muted, setMuted] = useState(false)

  const toggleDisplayStyle = useCallback(() => {
    setDisplayStyle(prev => {
      const next = prev === "circle" ? "flip" : "circle"
      try { localStorage.setItem(DISPLAY_STYLE_KEY, next) } catch {}
      return next
    })
  }, [])

  const toggleMute = useCallback(() => {
    setMuted(m => !m)
  }, [])

  return (
    <SessionStateContext.Provider value={{ displayStyle, muted, toggleDisplayStyle, toggleMute, setMuted }}>
      {children}
    </SessionStateContext.Provider>
  )
}

export function useSessionState() {
  const ctx = useContext(SessionStateContext)
  if (!ctx) throw new Error("useSessionState must be used within SessionStateProvider")
  return ctx
}
