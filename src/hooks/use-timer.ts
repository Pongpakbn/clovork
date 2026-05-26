"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { TRPCClientError } from "@trpc/client"
import { trpc } from "@/lib/trpc"
import { toast } from "sonner"
import { playAlarm, type AlarmType } from "@/lib/audio"
import { saveGuestSession, completeGuestSession, abandonGuestSession, getGuestCompletedCount, onGuestStorageChange, getGuestSessions } from "@/lib/guest-storage"
import {
  type TimerMode,
  type PersistedTimerState,
  loadCompletedSessions,
  saveCompletedSessions,
  saveTimerState,
  clearTimerState,
  loadTimerState,
  computeRecoveredTime,
  getNextMode,
} from "@/lib/timer-persistence"
import { sendNotification, requestNotificationPermission } from "@/lib/timer-notifications"

export type { TimerMode } from "@/lib/timer-persistence"

interface UseTimerOptions {
  isGuest?: boolean
  onComplete?: () => void
  onSessionComplete?: (sessionId: string) => void
  onBreakComplete?: () => void
}

function getDurationFromSettings(
  mode: TimerMode,
  settings: { workDuration?: number | null; shortBreakDuration?: number | null; longBreakDuration?: number | null } | null | undefined,
): number {
  let seconds: number
  switch (mode) {
    case "work": seconds = (settings?.workDuration ?? 25) * 60; break
    case "short_break": seconds = (settings?.shortBreakDuration ?? 5) * 60; break
    case "long_break": seconds = (settings?.longBreakDuration ?? 15) * 60; break
  }
  return Math.max(60, seconds)
}

export function useTimer({ isGuest, onComplete, onSessionComplete, onBreakComplete }: UseTimerOptions = {}) {
  const utils = trpc.useUtils()

  const { data: settings } = trpc.settings.get.useQuery(undefined, {
    staleTime: Infinity,
    enabled: !isGuest,
  })

  const startSession = trpc.sessions.start.useMutation()
  const completeSession = trpc.sessions.complete.useMutation()
  const abandonSession = trpc.sessions.abandon.useMutation()
  const checkAchievements = trpc.achievements.check.useMutation()
  const { data: streakData } = trpc.stats.getStreak.useQuery(undefined, {
    enabled: !isGuest,
  })

  // Recover persisted timer state (once)
  const recoveredRef = useRef<PersistedTimerState | null>(null)
  if (recoveredRef.current === null) {
    recoveredRef.current = loadTimerState()
  }
  const recovered = recoveredRef.current

  // Core state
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

  // Refs
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const completedSessionsRef = useRef(recovered?.completedSessions ?? loadCompletedSessions())
  const settingsSyncedRef = useRef(false)
  const prevStreakRef = useRef(0)
  const startTimeRef = useRef<number>(recovered?.isRunning ? recovered.startTime : 0)
  const baseTimeRef = useRef<number>(recovered?.isRunning ? recovered.baseTimeRemaining : 0)
  const baseElapsedRef = useRef<number>(0)
  const completingRef = useRef(false)
  const streakDataRef = useRef(streakData)
  const startRef = useRef<(taskIdOverride?: string) => Promise<void>>(undefined)

  const getDuration = useCallback(
    (m: TimerMode) => durationOverride ?? getDurationFromSettings(m, settings),
    [settings, durationOverride]
  )

  // Keep streakData ref in sync
  useEffect(() => { streakDataRef.current = streakData }, [streakData])

  // Initialize completedSessions from guest data
  useEffect(() => {
    if (isGuest && completedSessionsRef.current === 0) {
      const guestCount = getGuestCompletedCount()
      if (guestCount > 0) {
        completedSessionsRef.current = guestCount
        saveCompletedSessions(guestCount)
      }
    }
  }, [isGuest])

  // ── Guest multi-tab sync ──
  useEffect(() => {
    if (!isGuest) return
    return onGuestStorageChange((sessions) => {
      const completedWork = sessions.filter(s => s.completed && s.type === "work").length
      if (completedWork !== completedSessionsRef.current) {
        completedSessionsRef.current = completedWork
        saveCompletedSessions(completedWork)
      }
    })
  }, [isGuest])

  // Sync timer with settings on first load
  useEffect(() => {
    if (settings && !settingsSyncedRef.current) {
      settingsSyncedRef.current = true
      if (!recovered || (!recovered.isRunning && recovered.baseTimeRemaining === 0)) {
        setTimeRemaining(getDuration(mode))
      }
    }
  }, [settings, getDuration, mode, recovered])

  // Update display when mode changes while stopped
  useEffect(() => {
    if (!isRunning) setTimeRemaining(getDuration(mode))
  }, [mode, isRunning, getDuration])

  const clearTimer = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
  }, [])

  const handleComplete = useCallback(async () => {
    if (completingRef.current) return
    completingRef.current = true
    clearTimer()
    setIsRunning(false)

    const alarmType = (settings?.alarmSound as AlarmType) ?? "chime"
    playAlarm(alarmType).catch((err) => console.error("[timer] Alarm playback failed:", err))

    const notificationsEnabled = settings?.notificationsEnabled ?? true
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

          if (mode === "work") {
            try {
              earnedBadges = await checkAchievements.mutateAsync()
              for (const badge of earnedBadges) {
                toast.success(`${badge.icon} Achievement Unlocked: ${badge.name}!`, {
                  description: badge.name,
                })
              }
            } catch (err) {
                console.error("[timer] Failed to check achievements:", err)
              }
          }
        } catch {
          toast.error("Failed to save session — your session may not be recorded")
        }
      }
    }

    const duration = getDuration(mode) / 60
    const longBreakAfter = settings?.sessionsBeforeLongBreak ?? 4

    if (mode === "work") {
      completedSessionsRef.current += 1
      saveCompletedSessions(completedSessionsRef.current)
      toast.success(`Work session complete! (${duration} min)`, {
        description: earnedBadges.length > 0
          ? `${earnedBadges.length} new achievement${earnedBadges.length > 1 ? "s" : ""} unlocked!`
          : undefined,
      })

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
        const breakType = completedSessionsRef.current % longBreakAfter === 0 ? "long" : "short"
        sendNotification("Work session complete!", `Great job! Time for a ${breakType} break.`)
      }

      const nextMode = getNextMode(mode, completedSessionsRef.current, longBreakAfter)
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
      onBreakComplete?.()
    }

    if (currentSessionId && onSessionComplete) {
      onSessionComplete(currentSessionId)
    }
    setCurrentSessionId(null)
    clearTimerState()
    completingRef.current = false

    if (!isGuest && settings?.autoStartTimer) {
      setTimeout(() => startRef.current?.(), 300)
    }
  }, [
    clearTimer, currentSessionId, completeSession, utils, mode, getDuration,
    settings, isGuest, onComplete, onSessionComplete, onBreakComplete, checkAchievements,
  ])

  // Reset completion guard when starting a new session
  useEffect(() => { if (isRunning) completingRef.current = false }, [isRunning])

  // Recovery: if timer completed while away, auto-complete it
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
          const nextMode = getNextMode(recovered.mode, completedSessionsRef.current, longBreakAfter)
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
  }, [recovered, settings, getDuration, mode])

  // Timer tick
  useEffect(() => {
    if (isRunning) {
      if (startTimeRef.current === 0) {
        startTimeRef.current = Date.now()
        baseTimeRef.current = timeRemaining
        baseElapsedRef.current = elapsed
      }
      intervalRef.current = setInterval(() => {
        const deltaSeconds = Math.floor((Date.now() - startTimeRef.current) / 1000)
        const nextRemaining = baseTimeRef.current - deltaSeconds
        if (nextRemaining <= 0) {
          clearTimer()
          setTimeRemaining(0)
          handleComplete()
        } else {
          setTimeRemaining(nextRemaining)
        }
      }, 1000)
    } else {
      clearTimer()
      startTimeRef.current = 0
    }
    return clearTimer
  // timeRemaining and elapsed intentionally excluded — the interval reads from refs
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRunning, clearTimer, handleComplete])

  // Sleep/wake recovery + guest localStorage clear detection
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState !== "visible" || !isRunning) return

      // Guest: detect if localStorage was cleared while away
      if (isGuest) {
        const hasTimerState = localStorage.getItem("poromodo_timer_state")
        const hasSessions = localStorage.getItem("poromodo_guest_sessions")
        if (!hasTimerState && !hasSessions) {
          clearTimer()
          setIsRunning(false)
          setCurrentSessionId(null)
          clearTimerState()
          toast.success("Session state was lost. Starting fresh.")
          return
        }
      }

      const deltaSeconds = Math.floor((Date.now() - startTimeRef.current) / 1000)
      const nextRemaining = baseTimeRef.current - deltaSeconds
      if (nextRemaining <= 0) {
        clearTimer()
        setTimeRemaining(0)
        handleComplete()
      } else {
        setTimeRemaining(nextRemaining)
      }
    }
    document.addEventListener("visibilitychange", handleVisibility)
    return () => document.removeEventListener("visibilitychange", handleVisibility)
  }, [isRunning, handleComplete])

  // Tab close persistence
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
    if (isRunning || completingRef.current) return

    requestNotificationPermission()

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
        mode, isRunning: true, startTime: Date.now(), baseTimeRemaining: duration,
        currentSessionId: entry.id, linkedTaskId: effectiveTaskId, linkedTagId,
        completedSessions: completedSessionsRef.current,
      })
      return
    }

    let sessionId: string | null = null
    let finalTaskId = effectiveTaskId
    let finalTagId = linkedTagId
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
    } catch (err: unknown) {
      const code = err instanceof TRPCClientError ? err.data?.code : undefined
      if (code === "NOT_FOUND" && (effectiveTaskId || linkedTagId)) {
        finalTaskId = null
        finalTagId = null
        setLinkedTaskId(null)
        setLinkedTagId(null)
        try {
          const retryResult = await startSession.mutateAsync({
            type: mode,
            durationMinutes: Math.ceil(duration / 60),
          })
          if (retryResult[0]) {
            sessionId = retryResult[0].id
            setCurrentSessionId(sessionId)
          }
        } catch {
          toast.error("Failed to start session")
          return
        }
      } else {
        toast.error("Failed to start session")
        return
      }
    }

    setIsRunning(true)
    saveTimerState({
      mode, isRunning: true, startTime: Date.now(), baseTimeRemaining: duration,
      currentSessionId: sessionId, linkedTaskId: finalTaskId, linkedTagId: finalTagId,
      completedSessions: completedSessionsRef.current,
    })
  }, [isRunning, getDuration, mode, linkedTaskId, linkedTagId, isGuest, startSession])

  startRef.current = start

  const pause = useCallback(() => {
    setIsRunning(false)
    saveTimerState({
      mode, isRunning: false, startTime: 0, baseTimeRemaining: timeRemaining,
      currentSessionId, linkedTaskId, linkedTagId,
      completedSessions: completedSessionsRef.current,
    })
  }, [mode, timeRemaining, currentSessionId, linkedTaskId, linkedTagId])

  const reset = useCallback(() => {
    if (currentSessionId) {
      if (isGuest) {
        abandonGuestSession(currentSessionId)
      } else {
        abandonSession.mutate({ id: currentSessionId })
      }
    }
    clearTimer()
    setIsRunning(false)
    setCurrentSessionId(null)
    setTimeRemaining(getDuration(mode))
    setElapsed(0)
    clearTimerState()
  }, [clearTimer, getDuration, mode, currentSessionId, isGuest, abandonSession])

  const skip = useCallback(() => {
    if (currentSessionId) {
      if (isGuest) {
        abandonGuestSession(currentSessionId)
      } else {
        abandonSession.mutate({ id: currentSessionId })
      }
    }
    clearTimer()
    setIsRunning(false)
    setCurrentSessionId(null)
    const longBreakAfter = settings?.sessionsBeforeLongBreak ?? 4
    const nextMode = getNextMode(mode, completedSessionsRef.current, longBreakAfter)
    setMode(nextMode)
    setTimeRemaining(getDuration(nextMode))
    clearTimerState()
  }, [clearTimer, mode, settings, getDuration, currentSessionId, isGuest, abandonSession])

  const stop = useCallback(() => {
    if (currentSessionId) {
      if (isGuest) {
        abandonGuestSession(currentSessionId)
      } else {
        abandonSession.mutate({ id: currentSessionId })
      }
    }
    clearTimer()
    setIsRunning(false)
    setCurrentSessionId(null)
    clearTimerState()
  }, [clearTimer, currentSessionId, isGuest, abandonSession])

  // Guest→Auth transition
  const prevIsGuestRef = useRef(isGuest)
  useEffect(() => {
    if (prevIsGuestRef.current && !isGuest && isRunning) {
      stop()
      toast.success("Welcome back! Start a new session on your account.")
    }
    prevIsGuestRef.current = isGuest
  }, [isGuest, isRunning, stop])

  return {
    timeRemaining, elapsed, mode, setMode, setDuration: setDurationOverride,
    isRunning, linkedTaskId, setLinkedTaskId, linkedTagId, setLinkedTagId,
    start, pause, reset, skip, stop,
  }
}
