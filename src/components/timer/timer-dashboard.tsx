"use client"

import { useState, useMemo, useCallback, useEffect } from "react"
import dynamic from "next/dynamic"
import { useTimer } from "@/hooks/use-timer"
import { useKeyboardShortcuts } from "@/hooks/use-keyboard-shortcuts"
import { useSettingsQuery } from "@/lib/store"

import { TimerDisplay } from "@/components/timer/timer-display"
import { FlipTimer } from "@/components/timer/flip-timer"
import { TimerControls } from "@/components/timer/timer-controls"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { TimerModeSelector } from "@/components/timer/timer-mode-selector"
import { ControlDock } from "@/components/timer/control-dock"
import { BreakSuggestions } from "@/components/timer/break-suggestions"
import { NowPlayingCard } from "@/components/timer/now-playing-card"
import { YT_PLAYER_HOST_ID } from "@/lib/audio"
import { TimerProgress } from "@/components/timer/timer-progress"
import { useAmbientSounds } from "@/hooks/use-ambient-sounds"
import { useSessionState } from "@/hooks/use-session-state"
import { useTabTitle } from "@/hooks/use-tab-title"
import { useInstallPrompt } from "@/hooks/use-install-prompt"
import { useFullscreen } from "@/hooks/use-fullscreen"
import { useIdleReminder } from "@/hooks/use-idle-reminder"
import { useWakeLock } from "@/hooks/use-wake-lock"
import { getNextMode } from "@/lib/timer-persistence"
import type { TimerThemeType } from "@/lib/themes"
import type { TimerPosition } from "@/lib/store/types"

const POSITION_CLASS: Record<TimerPosition, string> = {
  center: "justify-center items-center",
  "top-left": "justify-start items-start pt-24",
  "top-right": "justify-start items-end pt-24",
  "bottom-left": "justify-end items-start pb-24",
}

// The break card already rides the tail of the work session (see its render
// gate) — this is how long before the alarm it appears.
const WIND_DOWN_SECONDS = 180

const FocusMode = dynamic(() => import("@/components/timer/focus-mode").then(m => ({ default: m.FocusMode })), { ssr: false })
const BreathingExercise = dynamic(() => import("@/components/timer/breathing-exercise").then(m => ({ default: m.BreathingExercise })), { ssr: false })

export function TimerDashboard() {
  const [focusMode, setFocusMode] = useState(false)
  const [breathingOpen, setBreathingOpen] = useState(false)
  const { displayStyle, muted, toggleMute } = useSessionState()

  const { isInstallable, promptInstall } = useInstallPrompt()

  const { data: settings } = useSettingsQuery()
  const timerTheme = (settings?.timerTheme as TimerThemeType | undefined) ?? "default"
  const timerPosition = settings?.timerPosition ?? "center"
  const timerOpacity = settings?.timerOpacity ?? 100

  const {
    timeRemaining, mode, setMode,
    isRunning,
    start, pause, reset, skip, stop,
    cyclePosition,
  } = useTimer({
    // Opening the exercise hands the next start to it (its onComplete calls
    // start()), so auto-start doesn't begin the session underneath it.
    onBreakComplete: () => {
      if (settings?.autoBreathingAfterBreak && !breathingOpen) {
        setBreathingOpen(true)
        return true
      }
      return false
    },
  })

  const totalTime = useMemo(() =>
    mode === "work" ? (settings?.workDuration ?? 25) * 60 :
    mode === "short_break" ? (settings?.shortBreakDuration ?? 5) * 60 :
    (settings?.longBreakDuration ?? 15) * 60
  , [mode, settings?.workDuration, settings?.shortBreakDuration, settings?.longBreakDuration])

  useTabTitle(timeRemaining, totalTime, mode, isRunning)

  // Which break follows the current work session — the break card shows that
  // list during the wind-down so the suggestion survives the work→break flip
  // without remounting (a remount re-rolls to a different idea mid-read).
  const upcomingBreak = getNextMode(
    "work",
    cyclePosition + 1,
    settings?.sessionsBeforeLongBreak ?? 4,
  )

  const { isFullscreen, toggleFullscreen, isSupported: fullscreenSupported, isFullscreenIdle } = useFullscreen()

  const handleStart = useCallback(() => {
    start()
  }, [start])

  // Stable identity for the memoized ControlDock — an inline arrow would
  // re-render the whole dock (settings sections included) every second.
  const handleOpenFocusMode = useCallback(() => setFocusMode(true), [])

  // The new mode's duration always comes fresh from settings — never a
  // click-time snapshot, which would go stale when a preset changes it.
  // Clicking the already-active pill is a no-op, not a hidden pause.
  const handleModeChange = useCallback((newMode: "work" | "short_break" | "long_break") => {
    if (newMode === mode) return
    if (isRunning) stop()
    setMode(newMode)
  }, [mode, isRunning, stop, setMode])

  useKeyboardShortcuts({
    onStart: isRunning ? pause : handleStart,
    onReset: reset,
    onSkip: skip,
    onToggleFullscreen: toggleFullscreen,
    onToggleMute: toggleMute,
  })

  useAmbientSounds(muted)

  // Not a render-time read: Notification.permission is external mutable state,
  // so reading it inline would never update. Refresh on window focus — the
  // likely moment the user changed it via site settings.
  const [notificationsBlocked, setNotificationsBlocked] = useState(false)
  useEffect(() => {
    const refresh = () => {
      setNotificationsBlocked(
        "Notification" in window && Notification.permission === "denied" && !!settings?.notificationsEnabled
      )
    }
    refresh()
    window.addEventListener("focus", refresh)
    return () => window.removeEventListener("focus", refresh)
  }, [settings?.notificationsEnabled])

  // Keep the screen on while a running session is on display
  useWakeLock(isRunning && (focusMode || isFullscreen))

  useIdleReminder(isRunning, !!settings?.notificationsEnabled && settings?.notifyIdleReminder !== false)

  return (
    <div className={`relative min-h-screen transition-opacity duration-1000 ${isFullscreenIdle ? "opacity-30" : ""}`} id="timer-main">
      {!focusMode && (mode !== "work" || (isRunning && timeRemaining <= WIND_DOWN_SECONDS)) && (
        <div className="hidden md:block fixed top-8 right-8 z-30">
          <BreakSuggestions mode={(mode === "work" ? upcomingBreak : mode) as "short_break" | "long_break"} />
        </div>
      )}

      {!focusMode && (
        <div
          className={`flex flex-col gap-6 sm:gap-10 md:gap-14 p-4 sm:p-8 min-h-screen transition-opacity duration-300 ${POSITION_CLASS[timerPosition]}`}
          style={{ opacity: timerOpacity / 100 }}
        >
          <TimerModeSelector
            mode={mode}
            workDuration={settings?.workDuration ?? 25}
            shortBreakDuration={settings?.shortBreakDuration ?? 5}
            longBreakDuration={settings?.longBreakDuration ?? 15}
            onModeChange={handleModeChange}
          />

          <div>
            {displayStyle === "circle" ? (
              <TimerDisplay timeRemaining={timeRemaining} />
            ) : (
              <FlipTimer
                timeRemaining={timeRemaining}
                mode={mode}
                isRunning={isRunning}
                showLabel={true}
                timerTheme={timerTheme}
              />
            )}
            <TimerProgress timeRemaining={timeRemaining} totalTime={totalTime} isRunning={isRunning} mascot={settings?.mascot ?? undefined} customMascotUrl={settings?.customMascotUrl ?? undefined} timerTheme={timerTheme} />
          </div>

          <div className="flex flex-col items-center gap-10">
            <TimerControls
              isRunning={isRunning}
              onStart={handleStart}
              onPause={pause}
              onReset={reset}
              onSkip={skip}
            />
          </div>
        </div>
      )}

      <ControlDock
        isFullscreen={isFullscreen}
        fullscreenSupported={fullscreenSupported}
        toggleFullscreen={toggleFullscreen}
        isInstallable={isInstallable}
        promptInstall={promptInstall}
        notificationsBlocked={notificationsBlocked}
        onOpenFocusMode={handleOpenFocusMode}
      />

      {/* YouTube now-playing mini card — hides itself when the sound is off */}
      <NowPlayingCard muted={muted} />
      {/* Permanent home of the YouTube iframe (moving it would reload it).
          The card pins and shows it over its player slot; hidden otherwise. */}
      <div
        id={YT_PLAYER_HOST_ID}
        style={{ display: "none" }}
        className="overflow-hidden rounded-lg bg-black"
      />

      <FocusMode
        open={focusMode}
        onClose={() => setFocusMode(false)}
        timeRemaining={timeRemaining}
        totalTime={totalTime}
        mode={mode}
        isRunning={isRunning}
        backgroundId={settings?.backgroundId ?? "cozy-room"}
        customBackgroundUrl={settings?.customBackgroundUrl}
        mascot={settings?.mascot ?? undefined}
        customMascotUrl={settings?.customMascotUrl ?? undefined}
        timerTheme={timerTheme}
        onStart={handleStart}
        onPause={pause}
        onReset={reset}
        onSkip={skip}
        muted={muted}
        onToggleMute={toggleMute}
      />

      <Dialog open={breathingOpen} onOpenChange={setBreathingOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-center">Breathing Exercise</DialogTitle>
            <DialogDescription className="sr-only">Follow the breathing pattern to relax</DialogDescription>
          </DialogHeader>
          <div className="flex justify-center py-4">
            <BreathingExercise onComplete={() => { setBreathingOpen(false); start() }} />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
