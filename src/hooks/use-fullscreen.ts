"use client"

import { useState, useCallback, useEffect, useRef } from "react"

export function useFullscreen() {
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [isIdle, setIsIdle] = useState(false)
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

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

  const isSupported = typeof window !== "undefined" && "requestFullscreen" in document.documentElement

  return { isFullscreen, toggleFullscreen, isSupported, isFullscreenIdle: isIdle }
}
