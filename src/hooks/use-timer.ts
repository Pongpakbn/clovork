"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { toast } from "sonner"
import { playAlarm, type AlarmType } from "@/lib/audio"
import { useSettingsQuery, db } from "@/lib/store"
import {
  type TimerMode,
  type PersistedTimerState,
  loadCompletedSessions,
  loadSkippedSessions,
  saveSkippedSessions,
  recordCompletedSession,
  saveTimerState,
  clearTimerState,
  loadTimerState,
  parseTimerState,
  computeRecoveredTime,
  claimCompletion,
  getNextMode,
} from "@/lib/timer-persistence"
import { sendNotification } from "@/lib/timer-notifications"
import { scheduleBackgroundDeadline } from "@/lib/background-deadline"
import { KEYS } from "@/lib/store/storage"

export type { TimerMode } from "@/lib/timer-persistence"

interface UseTimerOptions {
  /**
   * Called when a break ends. Return true when it takes over starting the
   * next session (the breathing exercise starts it on completion) — the
   * auto-start then stands down instead of running under the exercise.
   */
  onBreakComplete?: () => boolean | void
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

// When a run is due to finish (ms), or 0 when it has no start time.
function plannedEnd(startTime: number, baseTimeSeconds: number): number {
  return startTime ? startTime + baseTimeSeconds * 1000 : 0
}

export function useTimer({ onBreakComplete }: UseTimerOptions = {}) {
  const { data: settings } = useSettingsQuery()

  // Settings snapshot for the one-time initial state below. Read synchronously
  // from storage rather than through the query: the query-fed `settings`
  // resolves async, and the initial display/mode must already reflect custom
  // durations on the very first render after a reload — otherwise a stopped
  // timer shows (and, once started, runs) the DEFAULT length.
  const [initialSettings] = useState(() => db.getSettings())

  // Recover persisted timer state exactly once. State (not a ref) so the
  // recovered snapshot can seed the hooks below without reading refs in render.
  const [recovered] = useState<PersistedTimerState | null>(() => loadTimerState())
  const [initialCompletedSessions] = useState(() => loadCompletedSessions())
  const completedSessionsRef = useRef(initialCompletedSessions)
  // Mirror of the ref for render-path consumers — the break card picks its
  // short/long idea list from the upcoming break, and a ref can't be read in
  // render. Updated wherever the ref moves.
  const [completedSessions, setCompletedSessions] = useState(initialCompletedSessions)
  // Skipped work sessions today — they move the long-break cadence but not
  // the completed count. Decisions read storage (loadSkippedSessions); this
  // state only feeds the render-path cycle position.
  const [skippedSessions, setSkippedSessions] = useState(() => loadSkippedSessions())

  // Keep "today" current even when an idle tab stays open past midnight.
  // Focus/visibility cover sleep and browsers that suspend background timers.
  useEffect(() => {
    let day = new Date().toDateString()
    let midnightTimer: ReturnType<typeof setTimeout>
    const refreshDay = () => {
      const today = new Date().toDateString()
      if (today !== day) {
        day = today
        const count = loadCompletedSessions()
        completedSessionsRef.current = count
        setCompletedSessions(count)
        setSkippedSessions(loadSkippedSessions())
      }
      clearTimeout(midnightTimer)
      const midnight = new Date()
      midnight.setHours(24, 0, 0, 50)
      midnightTimer = setTimeout(refreshDay, midnight.getTime() - Date.now())
    }
    const onVisible = () => {
      if (document.visibilityState === "visible") refreshDay()
    }
    refreshDay()
    window.addEventListener("focus", refreshDay)
    document.addEventListener("visibilitychange", onVisible)
    return () => {
      clearTimeout(midnightTimer)
      window.removeEventListener("focus", refreshDay)
      document.removeEventListener("visibilitychange", onVisible)
    }
  }, [])

  // Did the persisted run finish while the app was closed? Derive it up front
  // so the initial state already reflects the completed session — the effect
  // below only performs the accompanying side effects.
  // Frozen at mount: recomputed per render, a restored run that later finishes
  // in the page would flip this true and the away effect below would count
  // the session a second time on top of handleComplete.
  const [completedWhileAway] = useState(
    () => !!recovered?.isRunning && computeRecoveredTime(recovered) <= 0
  )
  const awayNextMode = completedWhileAway
    ? getNextMode(
        recovered!.mode,
        initialCompletedSessions + loadSkippedSessions() + 1,
        initialSettings.sessionsBeforeLongBreak ?? 4,
      )
    : null

  // Core state
  const [mode, setModeState] = useState<TimerMode>(
    completedWhileAway ? awayNextMode! : (recovered?.mode ?? "work")
  )
  const [timeRemaining, setTimeRemaining] = useState(() => {
    if (completedWhileAway) return getDurationFromSettings(awayNextMode!, initialSettings)
    if (!recovered) return getDurationFromSettings("work", initialSettings)
    if (!recovered.isRunning && recovered.fresh) {
      return getDurationFromSettings(recovered.mode, initialSettings)
    }
    const t = computeRecoveredTime(recovered)
    // A stopped snapshot with an empty base is stale storage — show the mode's
    // full duration instead of 0:00 forever.
    if (!recovered.isRunning && t === 0 && recovered.baseTimeRemaining === 0) {
      return getDurationFromSettings(recovered.mode, initialSettings)
    }
    return t
  })
  const [isRunning, setIsRunning] = useState(
    completedWhileAway ? false : (recovered?.isRunning ?? false)
  )

  // Refs
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const startTimeRef = useRef<number>(recovered?.isRunning ? recovered.startTime : 0)
  const baseTimeRef = useRef<number>(recovered?.isRunning ? recovered.baseTimeRemaining : 0)
  // Latest remainder for the start/pause snapshots. Keeping timeRemaining
  // OUT of their deps gives those callbacks stable identities across ticks,
  // so the dashboard's callback chain (handleStart → TimerControls, keyboard
  // shortcuts) and the memoized controls/dock don't re-render every second.
  const latestRemainingRef = useRef(timeRemaining)
  useEffect(() => { latestRemainingRef.current = timeRemaining })
  const completingRef = useRef(false)
  const startRef = useRef<() => void>(undefined)
  const autoStartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const getDuration = useCallback(
    (m: TimerMode) => getDurationFromSettings(m, settings),
    [settings]
  )

  // Duration the stopped display should show for the current mode. Compared by
  // value (not callback identity) so an unrelated settings change can't wipe a
  // paused session's remaining time.
  const stoppedDuration = getDurationFromSettings(mode, settings)

  // Adjust the stopped display during render only when the mode's duration
  // actually changes — the React-endorsed replacement for a reset effect.
  // An untouched session tracks the new duration, but a paused mid-session
  // remainder is preserved (clamped if the new duration is now shorter) —
  // changing a setting must not silently discard paused progress.
  const [prevStoppedDuration, setPrevStoppedDuration] = useState(stoppedDuration)
  if (!isRunning && prevStoppedDuration !== stoppedDuration) {
    setPrevStoppedDuration(stoppedDuration)
    setTimeRemaining(prev =>
      prev === prevStoppedDuration ? stoppedDuration : Math.min(prev, stoppedDuration)
    )
  }

  const clearTimer = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current)
      timeoutRef.current = null
    }
  }, [])

  // Shared cleanup for reset/skip
  const clearAndStop = useCallback(() => {
    clearTimer()
    if (autoStartTimerRef.current) {
      clearTimeout(autoStartTimerRef.current)
      autoStartTimerRef.current = null
    }
    completingRef.current = false
    setIsRunning(false)
    clearTimerState()
  }, [clearTimer])

  const handleComplete = useCallback(async () => {
    if (completingRef.current) return
    completingRef.current = true
    clearTimer()
    setIsRunning(false)
    // Identify this run before it's zeroed below — other tabs adopting the
    // same run share the start time, which is how they dedupe the alarm.
    const finishedRunStart = startTimeRef.current
    const finishedRunEnd = plannedEnd(finishedRunStart, baseTimeRef.current)
    // End the run immediately so a racing visibilitychange handler can't
    // compute a stale remaining time and complete this session twice.
    startTimeRef.current = 0
    baseTimeRef.current = 0

    const alarmType = (settings?.alarmSound as AlarmType) ?? "chime"
    // alarmVolume, not masterVolume: the ambient mixer's master must not
    // decide how loud the end-of-session alarm rings.
    // Only one open tab per finished run rings and notifies (see
    // claimCompletion); every tab still updates its own UI state below.
    const claimed = claimCompletion(mode, finishedRunStart)
    claimed.then((won) => {
      if (!won) return
      playAlarm(alarmType, (settings?.alarmVolume ?? 100) / 100)
        .catch((err) => console.error("[timer] Alarm playback failed:", err))
    })

    const notificationsEnabled = settings?.notificationsEnabled ?? false
    const duration = getDuration(mode) / 60
    const longBreakAfter = settings?.sessionsBeforeLongBreak ?? 4
    let breakHandoff = false

    if (mode === "work") {
      completedSessionsRef.current = recordCompletedSession(finishedRunEnd, completedSessionsRef.current)
      setCompletedSessions(completedSessionsRef.current)
      // Position in the long-break cycle: finished plus skipped work sessions.
      const skipped = loadSkippedSessions()
      setSkippedSessions(skipped)
      const cyclePosition = completedSessionsRef.current + skipped
      toast.success(`Work session complete! (${duration} min)`)

      if (notificationsEnabled && settings?.notifyWorkComplete !== false) {
        const breakType = getNextMode("work", cyclePosition, longBreakAfter) === "long_break" ? "long" : "short"
        claimed.then((won) => {
          if (won) sendNotification("Work session complete!", `Great job! Time for a ${breakType} break.`)
        })
      }

      const nextMode = getNextMode(mode, cyclePosition, longBreakAfter)
      setModeState(nextMode)
      setTimeRemaining(getDurationFromSettings(nextMode, settings))
    } else {
      toast.success(`Break complete! Time to work.`)
      if (notificationsEnabled && settings?.notifyBreakComplete !== false) {
        claimed.then((won) => {
          if (won) sendNotification("Break complete!", "Time to focus again!")
        })
      }
      setModeState("work")
      setTimeRemaining(getDurationFromSettings("work", settings))
      breakHandoff = onBreakComplete?.() === true
    }

    clearTimerState()
    // completingRef resets once the post-completion state settles (effect
    // below) or when auto-start fires — not synchronously here.

    if (settings?.autoStartTimer && !breakHandoff) {
      autoStartTimerRef.current = setTimeout(() => {
        autoStartTimerRef.current = null
        completingRef.current = false
        startRef.current?.()
      }, 300)
    }
  }, [
    clearTimer, mode, getDuration, settings, onBreakComplete,
  ])

  // Keep the latest completion logic reachable from stable effect subscriptions
  const handleCompleteRef = useRef(handleComplete)
  useEffect(() => { handleCompleteRef.current = handleComplete }, [handleComplete])

  // Reset the completion guard once the stopped post-completion state settles
  useEffect(() => {
    if (!isRunning && timeRemaining > 0) completingRef.current = false
  }, [isRunning, timeRemaining])

  // Finalize a session that completed while the app was closed — side effects
  // only; the initial state above already reflects the completion.
  const awayFinalizedRef = useRef(false)
  useEffect(() => {
    if (!completedWhileAway || awayFinalizedRef.current) return
    awayFinalizedRef.current = true
    clearTimerState()
    startTimeRef.current = 0
    baseTimeRef.current = 0
    const notificationsEnabled = settings?.notificationsEnabled ?? false
    if (recovered?.mode === "work") {
      completedSessionsRef.current = recordCompletedSession(
        plannedEnd(recovered.startTime, recovered.baseTimeRemaining),
        completedSessionsRef.current,
      )
      setCompletedSessions(completedSessionsRef.current)
      toast.success("Your session completed while you were away!")
      if (notificationsEnabled && settings?.notifyWorkComplete !== false) {
        sendNotification("Work session complete!", "Great job! Time for a break.")
      }
    } else {
      toast.success("Your break completed while you were away!")
      if (notificationsEnabled && settings?.notifyBreakComplete !== false) {
        sendNotification("Break complete!", "Time to focus again!")
      }
    }
  }, [completedWhileAway, recovered, settings])

  // Timer tick — subscribed once per run; remaining time is always derived
  // from Date.now() against the run's start/base refs, never accumulated.
  // Two layers keep the flip clock on an even beat:
  //  1. A self-correcting setTimeout chain (NOT setInterval — interval ticks
  //     drift and bunch when the main thread is busy), each fire re-aimed at
  //     the run's next whole-second boundary.
  //  2. A rAF probe as a frame-accurate backstop: browsers may still delay
  //     or coalesce the timeout by tens of ms, but a probe running on every
  //     rendered frame promotes the display the instant the wall-clock
  //     second crosses — the flip lands within one frame of the boundary no
  //     matter how the timer was delayed. Idles at a Date.now() per frame,
  //     pauses with the tab like all rAF does (the visibilitychange handler
  //     covers wake-ups).
  useEffect(() => {
    if (isRunning) {
      let raf = 0
      let lastApplied = baseTimeRef.current - Math.floor((Date.now() - startTimeRef.current) / 1000)

      const compute = () =>
        baseTimeRef.current - Math.floor((Date.now() - startTimeRef.current) / 1000)

      // Returns true when the run just completed (nothing left to schedule)
      const apply = (): boolean => {
        const nextRemaining = compute()
        if (nextRemaining <= 0) {
          clearTimer()
          cancelAnimationFrame(raf)
          setTimeRemaining(0)
          handleCompleteRef.current()
          return true
        }
        if (nextRemaining !== lastApplied) {
          lastApplied = nextRemaining
          setTimeRemaining(nextRemaining)
        }
        return false
      }

      const tick = () => {
        if (apply()) return
        // elapsed % 1000 ∈ [0, 999] for a positive elapsed, so this delay is
        // always in (0, 1000] — never zero, never a tight loop.
        const elapsed = Date.now() - startTimeRef.current
        timeoutRef.current = setTimeout(tick, 1000 - (elapsed % 1000))
      }

      const probe = () => {
        // startTimeRef hits 0 the moment a run completes — stop deriving
        // (Date.now() - 0) would count wall-clock seconds since the epoch.
        if (startTimeRef.current !== 0) apply()
        raf = requestAnimationFrame(probe)
      }

      // 3. A worker-timed deadline: in a hidden tab rAF stops and the
      //    timeout chain is throttled to ~1/min, which would ring the alarm
      //    late. If it fires a hair early, re-aim at the remaining time.
      let cancelDeadline = () => {}
      const armDeadline = () => {
        const msLeft = baseTimeRef.current * 1000 - (Date.now() - startTimeRef.current)
        cancelDeadline = scheduleBackgroundDeadline(msLeft + 50, () => {
          cancelDeadline()
          if (startTimeRef.current !== 0 && !apply()) armDeadline()
        })
      }

      tick()
      raf = requestAnimationFrame(probe)
      armDeadline()

      return () => {
        clearTimer()
        cancelAnimationFrame(raf)
        cancelDeadline()
      }
    } else {
      clearTimer()
      startTimeRef.current = 0
    }
    return clearTimer
  }, [isRunning, clearTimer])

  // Sleep/wake recovery
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState !== "visible" || !isRunning) return
      if (startTimeRef.current === 0) return // no active run (just completed)

      const deltaSeconds = Math.floor((Date.now() - startTimeRef.current) / 1000)
      const nextRemaining = baseTimeRef.current - deltaSeconds
      if (nextRemaining <= 0) {
        clearTimer()
        setTimeRemaining(0)
        handleCompleteRef.current()
      } else {
        setTimeRemaining(nextRemaining)
      }
    }
    document.addEventListener("visibilitychange", handleVisibility)
    return () => document.removeEventListener("visibilitychange", handleVisibility)
  }, [isRunning, clearTimer])

  // Tab close / hide persistence. beforeunload alone is not enough — iOS
  // Safari and modern mobile Chrome ignore it — so the same snapshot is also
  // written on visibilitychange→hidden and pagehide, the reliable signals.
  useEffect(() => {
    const saveSnapshot = () => {
      if (!isRunning) return
      saveTimerState({
        mode,
        isRunning: true,
        startTime: startTimeRef.current,
        baseTimeRemaining: baseTimeRef.current,
      })
    }
    window.addEventListener("beforeunload", saveSnapshot)
    window.addEventListener("pagehide", saveSnapshot)
    const handleVisibility = () => {
      if (document.visibilityState === "hidden") saveSnapshot()
    }
    document.addEventListener("visibilitychange", handleVisibility)
    return () => {
      window.removeEventListener("beforeunload", saveSnapshot)
      window.removeEventListener("pagehide", saveSnapshot)
      document.removeEventListener("visibilitychange", handleVisibility)
    }
  }, [isRunning, mode])

  // Cross-tab sync: another tab wrote the timer state. Storage events fire
  // only in tabs OTHER than the writer, so adopting here can't loop — last
  // writer wins, which matches a single user with two windows open.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== KEYS.timerState) return
      const incoming = parseTimerState(e.newValue)
      if (!incoming) return // cleared elsewhere (reset/completed) — nothing to adopt
      if (autoStartTimerRef.current) {
        clearTimeout(autoStartTimerRef.current)
        autoStartTimerRef.current = null
      }
      completingRef.current = false
      clearTimer()
      setModeState(incoming.mode)
      setIsRunning(incoming.isRunning)
      if (incoming.isRunning) {
        startTimeRef.current = incoming.startTime
        baseTimeRef.current = incoming.baseTimeRemaining
        setTimeRemaining(computeRecoveredTime(incoming))
      } else {
        // Fresh = reset/skip elsewhere: full length per the
        // current settings (read from storage — this closure's are stale).
        const remaining = incoming.fresh
          ? getDurationFromSettings(incoming.mode, db.getSettings())
          : incoming.baseTimeRemaining
        startTimeRef.current = 0
        baseTimeRef.current = remaining
        setTimeRemaining(remaining)
      }
    }
    window.addEventListener("storage", onStorage)
    return () => window.removeEventListener("storage", onStorage)
  }, [clearTimer])

  // Clear any pending auto-start if the component unmounts
  useEffect(() => () => {
    if (autoStartTimerRef.current) clearTimeout(autoStartTimerRef.current)
  }, [])

  const start = useCallback(() => {
    if (isRunning || completingRef.current) return

    // Notifications are opt-in: the permission prompt lives in onboarding and
    // the Timer settings switch, never on Start.

    // Seed the run's reference points from the current remainder so the tick
    // and crash recovery both resume this session instead of restarting it.
    const remaining = latestRemainingRef.current
    startTimeRef.current = Date.now()
    baseTimeRef.current = remaining
    setIsRunning(true)
    saveTimerState({
      mode, isRunning: true, startTime: startTimeRef.current, baseTimeRemaining: remaining,
    })
  }, [isRunning, mode])

  useEffect(() => { startRef.current = start }, [start])

  const pause = useCallback(() => {
    setIsRunning(false)
    saveTimerState({
      mode, isRunning: false, startTime: 0, baseTimeRemaining: latestRemainingRef.current,
    })
  }, [mode])

  // Stop at a mode's full length and tell other tabs. A cleared key alone
  // can't do it: other tabs ignore a clear (completion clears too, and each
  // tab completes its own copy of the run), so they'd keep counting down —
  // and write their running snapshot back on hide, restarting this tab.
  const stopFresh = useCallback((nextMode: TimerMode) => {
    clearAndStop()
    setModeState(nextMode)
    setTimeRemaining(getDuration(nextMode))
    saveTimerState({
      mode: nextMode, isRunning: false, startTime: 0,
      baseTimeRemaining: getDuration(nextMode), fresh: true,
    })
  }, [clearAndStop, getDuration])

  const reset = useCallback(() => {
    stopFresh(mode)
  }, [stopFresh, mode])

  const skip = useCallback(() => {
    const longBreakAfter = settings?.sessionsBeforeLongBreak ?? 4
    // Cadence decisions must use today's count, not one carried past midnight
    completedSessionsRef.current = loadCompletedSessions(completedSessionsRef.current)
    setCompletedSessions(completedSessionsRef.current)
    // A skipped work session still advances the cycle, so skipping through
    // focus sessions reaches the long break; it never counts as completed.
    let skipped = loadSkippedSessions()
    if (mode === "work") {
      skipped += 1
      saveSkippedSessions(skipped)
    }
    setSkippedSessions(skipped)
    stopFresh(getNextMode(mode, completedSessionsRef.current + skipped, longBreakAfter))
  }, [stopFresh, mode, settings])

  return {
    timeRemaining, mode,
    isRunning, start, pause, reset, skip,
    completedSessions,
    // Finished + skipped work sessions today: where the long-break cycle is.
    cyclePosition: completedSessions + skippedSessions,
  }
}
