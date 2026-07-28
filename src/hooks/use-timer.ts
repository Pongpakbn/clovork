"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { toast } from "sonner"
import { playAlarm, type AlarmType } from "@/lib/audio"
import { useSettingsQuery } from "@/lib/store"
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

export function useTimer({ onBreakComplete }: UseTimerOptions = {}) {
  const { data: settings } = useSettingsQuery()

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
  const [isRunning, setIsRunning] = useState(recovered?.isRunning ?? false)

  // Refs
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const completedSessionsRef = useRef(loadCompletedSessions())
  const settingsSyncedRef = useRef(false)
  const startTimeRef = useRef<number>(recovered?.isRunning ? recovered.startTime : 0)
  const baseTimeRef = useRef<number>(recovered?.isRunning ? recovered.baseTimeRemaining : 0)
  const completingRef = useRef(false)
  const startRef = useRef<() => void>(undefined)
  const autoStartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const getDuration = useCallback(
    (m: TimerMode) => durationOverride ?? getDurationFromSettings(m, settings),
    [settings, durationOverride]
  )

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

  // Shared cleanup for reset/skip/stop
  const clearAndStop = useCallback(() => {
    clearTimer()
    if (autoStartTimerRef.current) {
      clearTimeout(autoStartTimerRef.current)
      autoStartTimerRef.current = null
    }
    setIsRunning(false)
    clearTimerState()
  }, [clearTimer])

  const handleComplete = useCallback(async () => {
    if (completingRef.current) return
    completingRef.current = true
    clearTimer()
    setIsRunning(false)

    const alarmType = (settings?.alarmSound as AlarmType) ?? "chime"
    playAlarm(alarmType).catch((err) => console.error("[timer] Alarm playback failed:", err))

    const notificationsEnabled = settings?.notificationsEnabled ?? true
    const duration = getDuration(mode) / 60
    const longBreakAfter = settings?.sessionsBeforeLongBreak ?? 4

    if (mode === "work") {
      completedSessionsRef.current += 1
      saveCompletedSessions(completedSessionsRef.current)
      toast.success(`Work session complete! (${duration} min)`)

      if (notificationsEnabled && settings?.notifyWorkComplete !== false) {
        const breakType = completedSessionsRef.current % longBreakAfter === 0 ? "long" : "short"
        sendNotification("Work session complete!", `Great job! Time for a ${breakType} break.`)
      }

      // Clear the override first so the next mode isn't staged with the work
      // override value — compute the new duration straight from settings.
      const nextMode = getNextMode(mode, completedSessionsRef.current, longBreakAfter)
      setDurationOverride(null)
      setMode(nextMode)
      setTimeRemaining(getDurationFromSettings(nextMode, settings))
    } else {
      toast.success(`Break complete! Time to work.`)
      if (notificationsEnabled && settings?.notifyBreakComplete !== false) {
        sendNotification("Break complete!", "Time to focus again!")
      }
      setDurationOverride(null)
      setMode("work")
      setTimeRemaining(getDurationFromSettings("work", settings))
      onBreakComplete?.()
    }

    clearTimerState()
    completingRef.current = false

    if (settings?.autoStartTimer) {
      autoStartTimerRef.current = setTimeout(() => {
        autoStartTimerRef.current = null
        startRef.current?.()
      }, 300)
    }
  }, [
    clearTimer, mode, getDuration, settings, onBreakComplete,
  ])

  // Reset completion guard when starting a new interval
  useEffect(() => { if (isRunning) completingRef.current = false }, [isRunning])

  // Recovery: if timer completed while away, auto-complete it
  const recoveryHandledRef = useRef(false)
  useEffect(() => {
    if (recovered && !recoveryHandledRef.current) {
      recoveryHandledRef.current = true
      if (recovered.isRunning && computeRecoveredTime(recovered) <= 0) {
        clearTimerState()
        setIsRunning(false)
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
  // timeRemaining intentionally excluded — the interval reads from refs
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRunning, clearTimer, handleComplete])

  // Sleep/wake recovery
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState !== "visible" || !isRunning) return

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
  }, [isRunning, handleComplete, clearTimer])

  // Tab close persistence
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (isRunning) {
        saveTimerState({
          mode,
          isRunning: true,
          startTime: startTimeRef.current,
          baseTimeRemaining: baseTimeRef.current,
        })
      }
    }
    window.addEventListener("beforeunload", handleBeforeUnload)
    return () => window.removeEventListener("beforeunload", handleBeforeUnload)
  }, [isRunning, mode])

  // Clear any pending auto-start if the component unmounts
  useEffect(() => () => {
    if (autoStartTimerRef.current) clearTimeout(autoStartTimerRef.current)
  }, [])

  const start = useCallback(() => {
    if (isRunning || completingRef.current) return

    requestNotificationPermission()

    const duration = getDuration(mode)

    setIsRunning(true)
    saveTimerState({
      mode, isRunning: true, startTime: Date.now(), baseTimeRemaining: duration,
    })
  }, [isRunning, getDuration, mode])

  startRef.current = start

  const pause = useCallback(() => {
    setIsRunning(false)
    saveTimerState({
      mode, isRunning: false, startTime: 0, baseTimeRemaining: timeRemaining,
    })
  }, [mode, timeRemaining])

  const reset = useCallback(() => {
    clearAndStop()
    setTimeRemaining(getDuration(mode))
  }, [clearAndStop, getDuration, mode])

  const skip = useCallback(() => {
    clearAndStop()
    const longBreakAfter = settings?.sessionsBeforeLongBreak ?? 4
    const nextMode = getNextMode(mode, completedSessionsRef.current, longBreakAfter)
    setMode(nextMode)
    setTimeRemaining(getDuration(nextMode))
  }, [clearAndStop, mode, settings, getDuration])

  const stop = useCallback(() => {
    clearAndStop()
  }, [clearAndStop])

  return {
    timeRemaining, mode, setMode, setDuration: setDurationOverride,
    isRunning, start, pause, reset, skip, stop,
  }
}
