"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { trpc } from "@/lib/trpc"
import { toast } from "sonner"

type TimerMode = "work" | "short_break" | "long_break"

interface UseTimerOptions {
  onComplete?: () => void
}

function sendNotification(title: string, body: string) {
  if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
    new Notification(title, {
      body,
      icon: "/favicon.ico",
      tag: "poromodo-timer",
    })
  }
}

export function useTimer({ onComplete }: UseTimerOptions = {}) {
  const utils = trpc.useUtils()

  const { data: settings } = trpc.settings.get.useQuery(undefined, {
    staleTime: Infinity,
  })

  const startSession = trpc.sessions.start.useMutation()
  const completeSession = trpc.sessions.complete.useMutation()

  const [mode, setMode] = useState<TimerMode>("work")
  const [timeRemaining, setTimeRemaining] = useState(25 * 60)
  const [isRunning, setIsRunning] = useState(false)
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null)
  const [linkedTaskId, setLinkedTaskId] = useState<string | null>(null)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const completedSessionsRef = useRef(0)

  const getDuration = useCallback(
    (m: TimerMode) => {
      if (!settings) return 25 * 60
      switch (m) {
        case "work":
          return (settings.workDuration ?? 25) * 60
        case "short_break":
          return (settings.shortBreakDuration ?? 5) * 60
        case "long_break":
          return (settings.longBreakDuration ?? 15) * 60
      }
    },
    [settings]
  )

  // Reset timer when mode or settings change
  useEffect(() => {
    if (!isRunning) {
      setTimeRemaining(getDuration(mode))
    }
  }, [mode, settings, getDuration, isRunning])

  const clearTimer = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
  }, [])

  const completingRef = useRef(false)

  const handleComplete = useCallback(async () => {
    if (completingRef.current) return
    completingRef.current = true
    clearTimer()
    setIsRunning(false)

    if (currentSessionId) {
      try {
        await completeSession.mutateAsync({ id: currentSessionId })
        utils.tasks.list.invalidate()
        utils.sessions.listToday.invalidate()
        utils.stats.getToday.invalidate()
      } catch {
        // silent fail
      }
    }

    const duration = getDuration(mode) / 60

    if (mode === "work") {
      completedSessionsRef.current += 1
      toast.success(`Work session complete! (${duration} min)`)
      sendNotification("Work session complete!", `Great job! Time for a ${settings?.sessionsBeforeLongBreak && completedSessionsRef.current % settings.sessionsBeforeLongBreak === 0 ? "long" : "short"} break.`)
      const longBreakAfter = settings?.sessionsBeforeLongBreak ?? 4
      const nextMode: TimerMode =
        completedSessionsRef.current % longBreakAfter === 0
          ? "long_break"
          : "short_break"
      setMode(nextMode)
      setTimeRemaining(getDuration(nextMode))
      onComplete?.()
    } else {
      toast.success(`Break complete! Time to work.`)
      sendNotification("Break complete!", "Time to focus again!")
      setMode("work")
      setTimeRemaining(getDuration("work"))
    }

    setCurrentSessionId(null)
  }, [
    clearTimer,
    currentSessionId,
    completeSession,
    utils,
    mode,
    getDuration,
    settings,
    onComplete,
  ])

  // Reset completion guard when starting a new session
  useEffect(() => {
    if (isRunning) {
      completingRef.current = false
    }
  }, [isRunning])

  useEffect(() => {
    if (isRunning) {
      intervalRef.current = setInterval(() => {
        setTimeRemaining(prev => {
          if (prev <= 1) {
            handleComplete()
            return 0
          }
          return prev - 1
        })
      }, 1000)
    } else {
      clearTimer()
    }

    return clearTimer
  }, [isRunning, clearTimer, handleComplete])

  const start = useCallback(async () => {
    if (isRunning) return

    // Request notification permission on first timer start
    if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "default") {
      Notification.requestPermission()
    }

    const duration = getDuration(mode)

    try {
      const result = await startSession.mutateAsync({
        taskId: linkedTaskId ?? undefined,
        type: mode,
        durationMinutes: Math.ceil(duration / 60),
      })

      if (result[0]) {
        setCurrentSessionId(result[0].id)
      }
    } catch {
      toast.error("Failed to start session")
      return
    }

    setIsRunning(true)
  }, [isRunning, getDuration, mode, linkedTaskId, startSession])

  const pause = useCallback(() => {
    setIsRunning(false)
  }, [])

  const reset = useCallback(() => {
    clearTimer()
    setIsRunning(false)
    setCurrentSessionId(null)
    setTimeRemaining(getDuration(mode))
  }, [clearTimer, getDuration, mode])

  const skip = useCallback(() => {
    clearTimer()
    setIsRunning(false)
    setCurrentSessionId(null)
    const longBreakAfter = settings?.sessionsBeforeLongBreak ?? 4
    if (mode === "work") {
      const nextMode: TimerMode =
        completedSessionsRef.current % longBreakAfter === 0
          ? "long_break"
          : "short_break"
      setMode(nextMode)
      setTimeRemaining(getDuration(nextMode))
    } else {
      setMode("work")
      setTimeRemaining(getDuration("work"))
    }
  }, [clearTimer, mode, settings, getDuration])

  return {
    timeRemaining,
    mode,
    isRunning,
    linkedTaskId,
    setLinkedTaskId,
    start,
    pause,
    reset,
    skip,
  }
}
