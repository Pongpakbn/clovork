"use client"

import { useState, useCallback, useEffect, useRef } from "react"

export function useFullscreen() {
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [isIdle, setIsIdle] = useState(false)
  // Initialized to false so SSR and the first client render agree; resolved to
  // the real browser capability after mount to avoid a hydration mismatch on
  // the Fullscreen button (which is gated on this value).
  const [isSupported, setIsSupported] = useState(false)
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- capability is a client-only constant read once on mount to avoid a hydration mismatch
    setIsSupported("requestFullscreen" in document.documentElement)
  }, [])

  useEffect(() => {
    const handleChange = () => setIsFullscreen(!!document.fullscreenElement)
    document.addEventListener("fullscreenchange", handleChange)
    return () => document.removeEventListener("fullscreenchange", handleChange)
  }, [])

  const resetIdle = useCallback(() => {
    setIsIdle(false)
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current)
  }, [])

  useEffect(() => {
    if (!isFullscreen) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- resetting idle when leaving fullscreen is a side-effect of external state
      setIsIdle(false)
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current)
      return
    }

    const activityEvents = ["mousemove", "keydown", "mousedown", "touchstart"] as const

    const handleActivity = () => {
      resetIdle()
      idleTimerRef.current = setTimeout(() => setIsIdle(true), 3 * 60 * 1000)
    }

    handleActivity()

    activityEvents.forEach(e => window.addEventListener(e, handleActivity, { passive: true }))
    return () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current)
      activityEvents.forEach(e => window.removeEventListener(e, handleActivity))
    }
  }, [isFullscreen, resetIdle])

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen()
      } else {
        await document.documentElement.requestFullscreen()
      }
    } catch {}
  }, [])

  return { isFullscreen, toggleFullscreen, isSupported, isFullscreenIdle: isIdle }
}
