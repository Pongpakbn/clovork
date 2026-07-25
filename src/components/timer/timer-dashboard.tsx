"use client"

import { useState, useMemo, useCallback } from "react"
import dynamic from "next/dynamic"
import { useTimer } from "@/hooks/use-timer"
import { useKeyboardShortcuts } from "@/hooks/use-keyboard-shortcuts"
import { useSettingsQuery } from "@/lib/store"

import { TimerDisplay } from "@/components/timer/timer-display"
import { FlipTimer } from "@/components/timer/flip-timer"
import { TimerControls } from "@/components/timer/timer-controls"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { TimerModeSelector } from "@/components/timer/timer-mode-selector"
import { TimerControlPill } from "@/components/timer/timer-control-pill"
import { getBackgroundUrl } from "@/components/timer/animated-background"
import { BreakSuggestions } from "@/components/timer/break-suggestions"
import { TimerProgress } from "@/components/timer/timer-progress"
import { useAmbientSounds } from "@/hooks/use-ambient-sounds"
import { useSessionState } from "@/hooks/use-session-state"
import { useInstallPrompt } from "@/hooks/use-install-prompt"
import { usePipTimer } from "@/hooks/use-pip-timer"
import { useFullscreen } from "@/hooks/use-fullscreen"
import { useIdleReminder } from "@/hooks/use-idle-reminder"

const FocusMode = dynamic(() => import("@/components/timer/focus-mode").then(m => ({ default: m.FocusMode })), { ssr: false })
const BreathingExercise = dynamic(() => import("@/components/timer/breathing-exercise").then(m => ({ default: m.BreathingExercise })), { ssr: false })

export function TimerDashboard() {
  const [focusMode, setFocusMode] = useState(false)
  const [breathingOpen, setBreathingOpen] = useState(false)
  const { displayStyle, muted, toggleMute } = useSessionState()

  const { isInstallable, promptInstall } = useInstallPrompt()

  const { data: settings } = useSettingsQuery()

  const {
    timeRemaining, elapsed, mode, setMode, setDuration,
    isRunning,
    start, pause, reset, skip, stop,
  } = useTimer({
    onBreakComplete: () => {
      if (settings?.autoBreathingAfterBreak && !breathingOpen) {
        setBreathingOpen(true)
      }
    },
  })

  const totalTime = useMemo(() =>
    mode === "work" ? (settings?.workDuration ?? 25) * 60 :
    mode === "short_break" ? (settings?.shortBreakDuration ?? 5) * 60 :
    (settings?.longBreakDuration ?? 15) * 60
  , [mode, settings?.workDuration, settings?.shortBreakDuration, settings?.longBreakDuration])

  const pipBackgroundUrl = getBackgroundUrl(settings?.backgroundId, settings?.customBackgroundUrl)
  const { isFullscreen, toggleFullscreen, isSupported: fullscreenSupported, isFullscreenIdle } = useFullscreen()

  const handleStart = useCallback(() => {
    start()
  }, [start])

  const handleModeChange = useCallback((newMode: "work" | "short_break" | "long_break", secs: number) => {
    if (isRunning) stop()
    setMode(newMode)
    setDuration(secs)
  }, [isRunning, stop, setMode, setDuration])

  const { isPipOpen, togglePip, isSupported: pipSupported } = usePipTimer({
    timeRemaining, mode, isRunning,
    backgroundUrl: pipBackgroundUrl,
    onStart: handleStart, onPause: pause, onReset: reset, onSkip: skip,
  })

  useKeyboardShortcuts({
    onStart: isRunning ? pause : handleStart,
    onReset: reset,
    onSkip: skip,
    onToggleFullscreen: toggleFullscreen,
    onTogglePip: togglePip,
  })

  useAmbientSounds(muted)

  const notificationsBlocked = typeof window !== "undefined" && "Notification" in window && Notification.permission === "denied" && !!settings?.notificationsEnabled

  useIdleReminder(isRunning, settings?.notifyIdleReminder ?? undefined)

  return (
    <div className={`relative min-h-screen transition-opacity duration-1000 ${isFullscreenIdle ? "opacity-30" : ""}`} id="timer-main">
      {!focusMode && mode !== "work" && (
        <div className="hidden md:block fixed top-8 right-8 z-30">
          <BreakSuggestions mode={mode as "short_break" | "long_break"} />
        </div>
      )}

      {!focusMode && (
        <div className="flex flex-col items-center justify-center gap-6 sm:gap-10 md:gap-14 p-4 sm:p-8 min-h-screen">
          <TimerModeSelector
            mode={mode}
            isRunning={isRunning}
            workDuration={settings?.workDuration ?? 25}
            shortBreakDuration={settings?.shortBreakDuration ?? 5}
            longBreakDuration={settings?.longBreakDuration ?? 15}
            onModeChange={handleModeChange}
          />

          <div>
            {displayStyle === "circle" ? (
              <TimerDisplay
                timeRemaining={timeRemaining}
                totalTime={totalTime}
                mode={mode}
                elapsed={elapsed}
              />
            ) : (
              <FlipTimer
                timeRemaining={timeRemaining}
                mode={mode}
                isRunning={isRunning}
                showLabel={true}
                timerTheme={settings?.timerTheme as import("@/lib/themes").TimerThemeType ?? "default"}
              />
            )}
            <TimerProgress timeRemaining={timeRemaining} totalTime={totalTime} mode={mode} isRunning={isRunning} mascot={settings?.mascot ?? undefined} customMascotUrl={settings?.customMascotUrl ?? undefined} />
          </div>

          <div className="flex flex-col items-center gap-10">
            <TimerControls
              isRunning={isRunning}
              onStart={handleStart}
              onPause={pause}
              onReset={reset}
            />
          </div>
        </div>
      )}

      <TimerControlPill
        isFullscreen={isFullscreen}
        fullscreenSupported={fullscreenSupported}
        toggleFullscreen={toggleFullscreen}
        isPipOpen={isPipOpen}
        pipSupported={pipSupported}
        togglePip={togglePip}
        isInstallable={isInstallable}
        promptInstall={promptInstall}
        notificationsBlocked={notificationsBlocked}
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
        elapsed={elapsed}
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
