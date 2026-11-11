"use client"

import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from "react"
import { KEYS } from "@/lib/store/storage"

function loadDisplayStyle(): "circle" | "flip" {
  if (typeof window === "undefined") return "circle"
  try {
    const stored = localStorage.getItem(KEYS.displayStyle)
    if (stored === "flip" || stored === "circle") return stored
  } catch {}
  return "circle"
}

function loadMuted(): boolean {
  if (typeof window === "undefined") return false
  try {
    return localStorage.getItem(KEYS.muted) === "true"
  } catch {}
  return false
}

interface SessionState {
  displayStyle: "circle" | "flip"
  muted: boolean
  setDisplayStyle: (style: "circle" | "flip") => void
  toggleMute: () => void
}

const SessionStateContext = createContext<SessionState | null>(null)

export function SessionStateProvider({ children }: { children: ReactNode }) {
  // Stored values are read up front. The provider renders no DOM of its own
  // and every consumer (timer dashboard, settings, sound popover) is
  // client-only (ssr:false), so this can't cause a hydration mismatch. A
  // post-mount load did harm: the first ambient-sound pass ran unmuted for a
  // muted user (spinning up sounds / the YouTube frame just to stop them),
  // and the flip clock flashed as the circle first. If an SSR'd consumer is
  // ever added, it must not render from these values before mount.
  const [displayStyle, setDisplayStyle] = useState<"circle" | "flip">(loadDisplayStyle)
  const [muted, setMuted] = useState(loadMuted)

  // Side effect lives after the setter, never inside a state updater —
  // updaters must stay pure (StrictMode double-invokes them).
  const selectDisplayStyle = useCallback((style: "circle" | "flip") => {
    setDisplayStyle(style)
    try { localStorage.setItem(KEYS.displayStyle, style) } catch {}
  }, [])

  const toggleMute = useCallback(() => {
    setMuted(m => !m)
  }, [])

  // Mute persists across reloads — a user who silenced the app shouldn't be
  // surprised by ambient sound coming back on the next visit.
  useEffect(() => {
    try { localStorage.setItem(KEYS.muted, String(muted)) } catch {}
  }, [muted])

  return (
    <SessionStateContext.Provider value={{ displayStyle, muted, setDisplayStyle: selectDisplayStyle, toggleMute }}>
      {children}
    </SessionStateContext.Provider>
  )
}

export function useSessionState() {
  const ctx = useContext(SessionStateContext)
  if (!ctx) throw new Error("useSessionState must be used within SessionStateProvider")
  return ctx
}
