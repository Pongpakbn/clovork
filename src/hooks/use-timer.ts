"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { trpc } from "@/lib/trpc"
import { toast } from "sonner"
import { playAlarm, type AlarmType } from "@/lib/audio"
import { saveGuestSession, completeGuestSession, getGuestCompletedCount } from "@/lib/guest-storage"

export type TimerMode = "work" | "short_break" | "long_break"

interface UseTimerOptions {
  isGuest?: boolean
  onComplete?: () => void
  onSessionComplete?: (sessionId: string) => void
}

const COMPLETED_SESSIONS_KEY = "poromodo_completed_sessions"
const TIMER_STATE_KEY = "poromodo_timer_state"

interface PersistedTimerState {
  mode: TimerMode
  isRunning: boolean
  startTime: number
  baseTimeRemaining: number
  currentSessionId: string | null
  linkedTaskId: string | null
  linkedTagId: string | null
  completedSessions: number
}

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

function saveTimerState(state: PersistedTimerState) {
  if (typeof window === "undefined") return
  try {
    localStorage.setItem(TIMER_STATE_KEY, JSON.stringify(state))
  } catch {}
}

function clearTimerState() {
  if (typeof window === "undefined") return
  try {
    localStorage.removeItem(TIMER_STATE_KEY)
  } catch {}
}

function loadTimerState(): PersistedTimerState | null {
  if (typeof window === "undefined") return null
  try {
    const raw = localStorage.getItem(TIMER_STATE_KEY)
    if (!raw) return null
    return JSON.parse(raw) as PersistedTimerState
  } catch {
    return null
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

let notificationsEnabled = true

export function setNotificationsEnabled(enabled: boolean) {
  notificationsEnabled = enabled
}

export function useTimer({ isGuest, onComplete, onSessionComplete }: UseTimerOptions = {}) {
  const utils = trpc.useUtils()

  const { data: settings } = trpc.settings.get.useQuery(undefined, {
    staleTime: Infinity,
    enabled: !isGuest,
  })

  const startSession = trpc.sessions.start.useMutation()
  const completeSession = trpc.sessions.complete.useMutation()
  const checkAchievements = trpc.achievements.check.useMutation()
  const { data: streakData } = trpc.stats.getStreak.useQuery(undefined, {
    enabled: !isGuest,
  })

  // Attempt to recover persisted timer state
  const recoveredRef = useRef<PersistedTimerState | null>(null)
  if (recoveredRef.current === null) {
    recoveredRef.current = loadTimerState()
  }
  const recovered = recoveredRef.current

  const computeRecoveredTime = (s: PersistedTimerState): number => {
    if (!s.isRunning) return s.baseTimeRemaining
    const elapsed = Math.floor((Date.now() - s.startTime) / 1000)
    return Math.max(0, s.baseTimeRemaining - elapsed)
  }

  const [mode, setMode] = useState<TimerMode>(recovered?.mode ?? "work")
  const [timeRemaining, setTimeRemaining] = useState(
    recovered ? computeRecoveredTime(recovered) : 25 * 60
  )
  const [durationOverride, setDurationOverride] = useState<number | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const [isRunning, setIsRunning] = useState(recovered?.isRunning ?? false)
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(recovered?.currentSessionId ?? null)
  const [linkedTaskId, setLinkedTaskId] = useState<string | null>(recovered?.linkedTaskId ?? null)
  const [linkedTagId, setLinkedTagId] = useState<string | null>(recovered?.linkedTagId ?? null)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const completedSessionsRef = useRef(recovered?.completedSessions ?? loadCompletedSessions())
  const settingsSyncedRef = useRef(false)
  const prevStreakRef = useRef(0)
  const startTimeRef = useRef<number>(recovered?.isRunning ? recovered.startTime : 0)
  const baseTimeRef = useRef<number>(recovered?.isRunning ? recovered.baseTimeRemaining : 0)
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
      // Don't override if recovering a running/paused timer
      if (!recovered || (!recovered.isRunning && recovered.baseTimeRemaining === 0)) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setTimeRemaining(getDuration(mode))
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  // Initialize completedSessionsRef from guest data if guest
  useEffect(() => {
    if (isGuest && completedSessionsRef.current === 0) {
      const guestCount = getGuestCompletedCount()
      if (guestCount > 0) {
        completedSessionsRef.current = guestCount
        saveCompletedSessions(guestCount)
      }
    }
  }, [isGuest])

  const startRef = useRef<(taskIdOverride?: string) => Promise<void>>(undefined)

  const handleComplete = useCallback(async () => {
    if (completingRef.current) return
    completingRef.current = true
    clearTimer()
    setIsRunning(false)

    // Play alarm sound
    const alarmType = (settings?.alarmSound as AlarmType) ?? "chime"
    playAlarm(alarmType).catch(() => {})

    // Sync notification preference
    if (settings?.notificationsEnabled != null) {
      setNotificationsEnabled(settings.notificationsEnabled)
    }

    let earnedBadges: { id: string; name: string; icon: string }[] = []

    if (currentSessionId) {
      if (isGuest) {
        completeGuestSession(currentSessionId)
      } else {
        try {
          await completeSession.mutateAsync({ id: currentSessionId })
          utils.tasks.list.invalidate()
          utils.sessions.listToday.invalidate()
          utils.stats.getToday.invalidate()
          utils.stats.getStreak.invalidate()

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
      if (notificationsEnabled && (isGuest || settings?.notifyWorkComplete !== false)) {
        sendNotification("Work session complete!", `Great job! Time for a ${settings?.sessionsBeforeLongBreak && completedSessionsRef.current % settings.sessionsBeforeLongBreak === 0 ? "long" : "short"} break.`)
      }
      const longBreakAfter = settings?.sessionsBeforeLongBreak ?? 4
      const nextMode: TimerMode =
        completedSessionsRef.current % longBreakAfter === 0
          ? "long_break"
          : "short_break"
      setMode(nextMode)
      setTimeRemaining(getDuration(nextMode))
      setElapsed(0)
      setDurationOverride(null)
      onComplete?.()
    } else {
      toast.success(`Break complete! Time to work.`)
      if (notificationsEnabled && (isGuest || settings?.notifyBreakComplete !== false)) {
        sendNotification("Break complete!", "Time to focus again!")
      }
      setMode("work")
      setTimeRemaining(getDuration("work"))
      setElapsed(0)
      setDurationOverride(null)
    }

    if (currentSessionId && onSessionComplete) {
      onSessionComplete(currentSessionId)
    }
    setCurrentSessionId(null)
    clearTimerState()
    completingRef.current = false

    // Auto-start next segment if enabled
    if (!isGuest && settings?.autoStartTimer) {
      setTimeout(() => startRef.current?.(), 300)
    }
  }, [
    clearTimer,
    currentSessionId,
    completeSession,
    utils,
    mode,
    getDuration,
    settings,
    isGuest,
    onComplete,
    onSessionComplete,
  ])

  // Reset completion guard when starting a new session
  useEffect(() => {
    if (isRunning) {
      completingRef.current = false
    }
  }, [isRunning])

  // Handle recovery: if timer completed while away, auto-complete it
  const recoveryHandledRef = useRef(false)
  useEffect(() => {
    if (recovered && !recoveryHandledRef.current) {
      recoveryHandledRef.current = true
      if (recovered.isRunning && computeRecoveredTime(recovered) <= 0) {
        clearTimerState()
        setIsRunning(false)
        setCurrentSessionId(null)
        const longBreakAfter = settings?.sessionsBeforeLongBreak ?? 4
        if (recovered.mode === "work") {
          completedSessionsRef.current += 1
          saveCompletedSessions(completedSessionsRef.current)
          const nextMode: TimerMode =
            completedSessionsRef.current % longBreakAfter === 0
              ? "long_break"
              : "short_break"
          setMode(nextMode)
          setTimeRemaining(getDuration(nextMode))
          toast.success("Your session completed while you were away!")
        } else {
          setMode("work")
          setTimeRemaining(getDuration("work"))
          toast.success("Your break completed while you were away!")
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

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

        const nextRemaining = baseTimeRef.current - deltaSeconds
        if (nextRemaining <= 0) {
          setTimeRemaining(0)
          handleComplete()
        } else {
          setTimeRemaining(nextRemaining)
        }
      }, 250)
    } else {
      clearTimer()
      startTimeRef.current = 0
    }

    return clearTimer
  }, [isRunning, clearTimer, handleComplete])

  // Sleep/wake: recalculate on visibility change
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState !== "visible" || !isRunning) return
      const now = Date.now()
      const deltaSeconds = Math.floor((now - startTimeRef.current) / 1000)
      const nextRemaining = baseTimeRef.current - deltaSeconds
      if (nextRemaining <= 0) {
        setTimeRemaining(0)
        handleComplete()
      } else {
        setTimeRemaining(nextRemaining)
      }
    }
    document.addEventListener("visibilitychange", handleVisibility)
    return () => document.removeEventListener("visibilitychange", handleVisibility)
  }, [isRunning, handleComplete])

  // Tab close: persist state synchronously
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (isRunning) {
        saveTimerState({
          mode,
          isRunning: true,
          startTime: startTimeRef.current,
          baseTimeRemaining: baseTimeRef.current,
          currentSessionId,
          linkedTaskId,
          linkedTagId,
          completedSessions: completedSessionsRef.current,
        })
      }
    }
    window.addEventListener("beforeunload", handleBeforeUnload)
    return () => window.removeEventListener("beforeunload", handleBeforeUnload)
  }, [isRunning, mode, currentSessionId, linkedTaskId, linkedTagId])

  const start = useCallback(async (taskIdOverride?: string) => {
    if (isRunning) return
    if (completingRef.current) return

    // Request notification permission on first timer start
    if (notificationsEnabled && typeof window !== "undefined" && "Notification" in window && Notification.permission === "default") {
      Notification.requestPermission()
    }

    const duration = getDuration(mode)
    const effectiveTaskId = taskIdOverride ?? linkedTaskId

    if (isGuest) {
      const entry = saveGuestSession({
        type: mode,
        durationMinutes: Math.ceil(duration / 60),
        taskId: effectiveTaskId,
        tagId: linkedTagId,
      })
      setCurrentSessionId(entry.id)
      setIsRunning(true)
      saveTimerState({
        mode,
        isRunning: true,
        startTime: Date.now(),
        baseTimeRemaining: duration,
        currentSessionId: entry.id,
        linkedTaskId: effectiveTaskId,
        linkedTagId,
        completedSessions: completedSessionsRef.current,
      })
      return
    }

    let sessionId: string | null = null
    try {
      const result = await startSession.mutateAsync({
        taskId: effectiveTaskId ?? undefined,
        type: mode,
        durationMinutes: Math.ceil(duration / 60),
        tagId: linkedTagId ?? undefined,
      })

      if (result[0]) {
        sessionId = result[0].id
        setCurrentSessionId(sessionId)
      }
    } catch {
      toast.error("Failed to start session")
      return
    }

    setIsRunning(true)
    saveTimerState({
      mode,
      isRunning: true,
      startTime: Date.now(),
      baseTimeRemaining: duration,
      currentSessionId: sessionId,
      linkedTaskId: effectiveTaskId,
      linkedTagId,
      completedSessions: completedSessionsRef.current,
    })
  }, [isRunning, getDuration, mode, linkedTaskId, linkedTagId, isGuest, startSession, currentSessionId])

  // Keep startRef in sync so handleComplete's auto-start uses the latest closure
  startRef.current = start

  const pause = useCallback(() => {
    setIsRunning(false)
    saveTimerState({
      mode,
      isRunning: false,
      startTime: 0,
      baseTimeRemaining: timeRemaining,
      currentSessionId,
      linkedTaskId,
      linkedTagId,
      completedSessions: completedSessionsRef.current,
    })
  }, [mode, timeRemaining, currentSessionId, linkedTaskId, linkedTagId])

  const reset = useCallback(() => {
    clearTimer()
    setIsRunning(false)
    setCurrentSessionId(null)
    setTimeRemaining(getDuration(mode))
    setElapsed(0)
    clearTimerState()
  }, [clearTimer, getDuration, mode])

  const skip = useCallback(() => {
    clearTimer()
    setIsRunning(false)
    setCurrentSessionId(null)
    const longBreakAfter = settings?.sessionsBeforeLongBreak ?? 4
    let nextMode: TimerMode
    if (mode === "work") {
      nextMode =
        completedSessionsRef.current % longBreakAfter === 0
          ? "long_break"
          : "short_break"
    } else {
      nextMode = "work"
    }
    setMode(nextMode)
    setTimeRemaining(getDuration(nextMode))
    clearTimerState()
  }, [clearTimer, mode, settings, getDuration])

  const stop = useCallback(() => {
    clearTimer()
    setIsRunning(false)
    setCurrentSessionId(null)
    clearTimerState()
  }, [clearTimer])

  // Guest→Auth transition: stop active timer when user logs in
  const prevIsGuestRef = useRef(isGuest)
  useEffect(() => {
    if (prevIsGuestRef.current && !isGuest && isRunning) {
      stop()
      toast.success("Welcome back! Start a new session on your account.")
    }
    prevIsGuestRef.current = isGuest
  }, [isGuest, isRunning, stop])

  return {
    timeRemaining,
    elapsed,
    mode,
    setMode,
    setDuration: setDurationOverride,
    isRunning,
    linkedTaskId,
    setLinkedTaskId,
    linkedTagId,
    setLinkedTagId,
    start,
    pause,
    reset,
    skip,
    stop,
  }
}
