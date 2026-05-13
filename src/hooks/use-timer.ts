"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { trpc } from "@/lib/trpc"
import { toast } from "sonner"
import { playAlarm, type AlarmType } from "@/lib/audio"

export type TimerMode = "work" | "short_break" | "long_break"
type TimerStyle = "countdown" | "stopwatch"

interface UseTimerOptions {
  onComplete?: () => void
}

const COMPLETED_SESSIONS_KEY = "poromodo_completed_sessions"

function loadCompletedSessions(): number {
  if (typeof window === "undefined") return 0
  try {
    const stored = localStorage.getItem(COMPLETED_SESSIONS_KEY)
    return stored ? parseInt(stored, 10) : 0
  } catch {
    return 0
  }
}

function saveCompletedSessions(count: number) {
  if (typeof window === "undefined") return
  try {
    localStorage.setItem(COMPLETED_SESSIONS_KEY, String(count))
  } catch {
    // storage full or unavailable — non-critical
  }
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
  const checkAchievements = trpc.achievements.check.useMutation()
  const { data: streakData } = trpc.stats.getStreak.useQuery()

  const [mode, setMode] = useState<TimerMode>("work")
  const [timerStyle, setTimerStyle] = useState<TimerStyle>("countdown")
  const [timeRemaining, setTimeRemaining] = useState(25 * 60)
  // Override duration set by template (overrides settings-derived duration while set)
  const [durationOverride, setDurationOverride] = useState<number | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const [isRunning, setIsRunning] = useState(false)
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null)
  const [linkedTaskId, setLinkedTaskId] = useState<string | null>(null)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const completedSessionsRef = useRef(loadCompletedSessions())
  const settingsSyncedRef = useRef(false)
  const prevStreakRef = useRef(0)
  // Set to true when auto-start should fire after next mode change
  const [pendingAutoStart, setPendingAutoStart] = useState(false)
  const startTimeRef = useRef<number>(0)
  const baseTimeRef = useRef<number>(0)
  const baseElapsedRef = useRef<number>(0)

  const getDuration = useCallback(
    (m: TimerMode) => {
      if (durationOverride !== null) return durationOverride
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
    [settings, durationOverride]
  )

  // Sync timer with settings only on first load (not on every settings re-fetch)
  useEffect(() => {
    if (settings && !settingsSyncedRef.current) {
      settingsSyncedRef.current = true
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setTimeRemaining(getDuration(mode))
    }
  }, [settings, getDuration, mode])

  // Update display when mode changes while stopped
  useEffect(() => {
    if (!isRunning) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setTimeRemaining(getDuration(mode))
    }
  }, [mode, isRunning, getDuration])

  const clearTimer = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
  }, [])

  const completingRef = useRef(false)
  const streakDataRef = useRef(streakData)

  // Keep streakData ref in sync
  useEffect(() => {
    streakDataRef.current = streakData
  }, [streakData])

  const handleComplete = useCallback(async () => {
    if (completingRef.current) return
    completingRef.current = true
    clearTimer()
    setIsRunning(false)

    // Play alarm sound
    const alarmType = (settings?.alarmSound as AlarmType) ?? "chime"
    playAlarm(alarmType).catch(() => {})

    let earnedBadges: { id: string; name: string; icon: string }[] = []

    if (currentSessionId) {
      try {
        await completeSession.mutateAsync({ id: currentSessionId })
        utils.tasks.list.invalidate()
        utils.sessions.listToday.invalidate()
        utils.stats.getToday.invalidate()
        utils.stats.getStreak.invalidate()
        utils.garden.list.invalidate()

        // Check for newly unlocked achievements
        if (mode === "work") {
          try {
            earnedBadges = await checkAchievements.mutateAsync()
            for (const badge of earnedBadges) {
              toast.success(`${badge.icon} Achievement Unlocked: ${badge.name}!`, {
                description: badge.name,
              })
            }
          } catch {}
        }
      } catch {
        toast.error("Failed to save session — your session may not be recorded")
      }
    }

    const duration = getDuration(mode) / 60

    if (mode === "work") {
      completedSessionsRef.current += 1
      saveCompletedSessions(completedSessionsRef.current)
      toast.success(`Work session complete! (${duration} min)`, {
        description: earnedBadges.length > 0
          ? `${earnedBadges.length} new achievement${earnedBadges.length > 1 ? "s" : ""} unlocked!`
          : undefined,
      })
      toast("🌱 A new plant has been added to your garden!", {
        duration: 3000,
      })

      // Streak milestone toasts
      const currentStreak = streakDataRef.current?.streak ?? 0
      if (currentStreak >= 3 && currentStreak !== prevStreakRef.current) {
        toast.success(`🔥 ${currentStreak}-day streak! Keep it up!`, { duration: 5000 })
      }
      if (currentStreak === 7 && prevStreakRef.current < 7) {
        toast.success("⭐ One full week! You're a Week Warrior!", { duration: 5000 })
      }
      if (currentStreak === 30 && prevStreakRef.current < 30) {
        toast.success("🏆 One month of focus! Incredible!", { duration: 5000 })
      }
      prevStreakRef.current = currentStreak
      sendNotification("Work session complete!", `Great job! Time for a ${settings?.sessionsBeforeLongBreak && completedSessionsRef.current % settings.sessionsBeforeLongBreak === 0 ? "long" : "short"} break.`)
      const longBreakAfter = settings?.sessionsBeforeLongBreak ?? 4
      const nextMode: TimerMode =
        completedSessionsRef.current % longBreakAfter === 0
          ? "long_break"
          : "short_break"
      setMode(nextMode)
      setTimeRemaining(getDuration(nextMode))
      setElapsed(0)
      // Clear template override so next session uses settings
      setDurationOverride(null)
      onComplete?.()
      // Auto-start break if enabled
      if (settings?.autoStartBreaks) {
        setPendingAutoStart(true)
      }
    } else {
      toast.success(`Break complete! Time to work.`)
      sendNotification("Break complete!", "Time to focus again!")
      setMode("work")
      setTimeRemaining(getDuration("work"))
      setElapsed(0)
      // Clear template override so next session uses settings
      setDurationOverride(null)
      // Auto-start work if enabled
      if (settings?.autoStartWork) {
        setPendingAutoStart(true)
      }
    }

    setCurrentSessionId(null)
    completingRef.current = false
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
      // completion guard is reset inside handleComplete, 
      // but if user manually stops and starts, we should reset it
      completingRef.current = false
    }
  }, [isRunning])

  useEffect(() => {
    if (isRunning) {
      if (startTimeRef.current === 0) {
        startTimeRef.current = Date.now()
        baseTimeRef.current = timeRemaining
        baseElapsedRef.current = elapsed
      }
      
      intervalRef.current = setInterval(() => {
        const now = Date.now()
        const deltaSeconds = Math.floor((now - startTimeRef.current) / 1000)

        if (timerStyle === "countdown") {
          const nextRemaining = baseTimeRef.current - deltaSeconds
          if (nextRemaining <= 0) {
            setTimeRemaining(0)
            handleComplete()
          } else {
            setTimeRemaining(nextRemaining)
          }
        } else {
          setElapsed(baseElapsedRef.current + deltaSeconds)
        }
      }, 250)
    } else {
      clearTimer()
      startTimeRef.current = 0
    }

    return clearTimer
  }, [isRunning, clearTimer, handleComplete, timerStyle])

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

  // Trigger auto-start when pending flag is set and timer is stopped
  useEffect(() => {
    if (pendingAutoStart && !isRunning) {
      setPendingAutoStart(false)
      start()
    }
  }, [pendingAutoStart, isRunning, start])

  const pause = useCallback(() => {
    setIsRunning(false)
  }, [])

  const reset = useCallback(() => {
    clearTimer()
    setIsRunning(false)
    setCurrentSessionId(null)
    setTimeRemaining(getDuration(mode))
    setElapsed(0)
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

  const stop = useCallback(() => {
    clearTimer()
    setIsRunning(false)
    setCurrentSessionId(null)
  }, [clearTimer])

  return {
    timeRemaining,
    elapsed,
    mode,
    timerStyle,
    setTimerStyle,
    setMode,
    setDuration: setDurationOverride,
    isRunning,
    linkedTaskId,
    setLinkedTaskId,
    start,
    pause,
    reset,
    skip,
    stop,
  }
}
