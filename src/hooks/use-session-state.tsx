"use client"

import { createContext, useContext, useState, useCallback, useEffect, useRef, type ReactNode } from "react"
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
  // Initialize from SSR-safe defaults and adopt stored values post-mount: the
  // provider renders inside the server-rendered app shell, so the first client
  // render must match the server output (React 19 surfaces any mismatch).
  // All current consumers render with ssr:false anyway — this keeps a future
  // SSR'd consumer from breaking hydration.
  const [displayStyle, setDisplayStyle] = useState<"circle" | "flip">("circle")
  const [muted, setMuted] = useState(false)
  const hydratedRef = useRef(false)

  useEffect(() => {
    // Post-mount load is deliberate (see the comment above) — reading storage
    // in the useState initializer would diverge from the SSR'd defaults and
    // fail hydration. The one extra render is the price of correctness.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDisplayStyle(loadDisplayStyle())
    setMuted(loadMuted())
    hydratedRef.current = true
  }, [])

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
  // surprised by ambient sound coming back on the next visit. Skipped until
  // the stored value is loaded, or the default would overwrite it.
  useEffect(() => {
    if (!hydratedRef.current) return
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
