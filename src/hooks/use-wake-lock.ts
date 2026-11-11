"use client"

import { useEffect } from "react"

/**
 * Hold a screen wake lock while `active` — the timer running in Focus Mode or
 * fullscreen, views meant to be watched, where the display dimming mid-session
 * defeats the point. The browser drops the lock whenever the page is hidden,
 * so it's re-requested when the page becomes visible again. Best effort: where
 * the API is missing or refuses (battery saver, permissions policy) nothing
 * happens.
 */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || typeof navigator === "undefined" || !("wakeLock" in navigator)) return
    let sentinel: WakeLockSentinel | null = null
    let cancelled = false

    const acquire = () => {
      if (document.visibilityState !== "visible" || sentinel) return
      navigator.wakeLock
        .request("screen")
        .then((s) => {
          if (cancelled) {
            s.release().catch(() => {})
            return
          }
          sentinel = s
          s.addEventListener("release", () => {
            if (sentinel === s) sentinel = null
          })
        })
        .catch(() => {})
    }

    acquire()
    document.addEventListener("visibilitychange", acquire)
    return () => {
      cancelled = true
      document.removeEventListener("visibilitychange", acquire)
      sentinel?.release().catch(() => {})
      sentinel = null
    }
  }, [active])
}
