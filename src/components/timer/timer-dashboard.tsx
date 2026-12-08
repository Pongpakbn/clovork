"use client"

import { useState, useMemo, useCallback, useEffect, useRef } from "react"
import { motion, useDragControls, useMotionValue } from "framer-motion"
import dynamic from "next/dynamic"
import { useTimer } from "@/hooks/use-timer"
import { useKeyboardShortcuts } from "@/hooks/use-keyboard-shortcuts"
import { useSettingsQuery } from "@/lib/store"
import { useSettings } from "@/hooks/use-settings"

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
  const timerOpacity = settings?.timerOpacity ?? 100
  const timerScale = settings?.timerScale ?? 100

  // Drag-to-move: the cluster drifts from its centred home by tx/ty (px),
  // saved in settings. Offsets are trusted only at apply time, so each drop
  // and each restore nudges the cluster back inside the viewport.
  const prefs = useSettings()
  const tx = useMotionValue(0)
  const ty = useMotionValue(0)
  const dragControls = useDragControls()
  const clusterRef = useRef<HTMLDivElement | null>(null)
  const draggingRef = useRef(false)
  const commitTimerPos = useCallback(() => {
    const el = clusterRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    let dx = 0
    let dy = 0
    if (r.left < 4) dx = 4 - r.left
    else if (r.right > window.innerWidth - 4) dx = window.innerWidth - 4 - r.right
    if (r.top < 4) dy = 4 - r.top
    else if (r.bottom > window.innerHeight - 4) dy = window.innerHeight - 4 - r.bottom
    if (dx) tx.set(tx.get() + dx)
    if (dy) ty.set(ty.get() + dy)
  }, [tx, ty])
  useEffect(() => {
    if (draggingRef.current) return
    tx.set(prefs.timerX ?? 0)
    ty.set(prefs.timerY ?? 0)
    if (!prefs.timerX && !prefs.timerY) return
    const id = requestAnimationFrame(commitTimerPos)
    return () => cancelAnimationFrame(id)
    // timerScale: a bigger timer can push a moved cluster off-screen — re-clamp.
  }, [prefs.timerX, prefs.timerY, timerScale, tx, ty, commitTimerPos])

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
        <div className="flex items-center justify-center p-4 sm:p-8 min-h-screen">
        <motion.div
          ref={clusterRef}
          drag
          dragListener={false}
          dragControls={dragControls}
          dragMomentum={false}
          onDragStart={() => { draggingRef.current = true }}
          onDragEnd={() => {
            draggingRef.current = false
            commitTimerPos()
            prefs.setTimerPos(Math.round(tx.get()), Math.round(ty.get()))
          }}
          style={{ x: tx, y: ty, opacity: timerOpacity / 100 }}
          className="flex flex-col items-center gap-6 sm:gap-10 md:gap-14 transition-opacity duration-300"
        >
          <TimerModeSelector
            mode={mode}
            workDuration={settings?.workDuration ?? 25}
            shortBreakDuration={settings?.shortBreakDuration ?? 5}
            longBreakDuration={settings?.longBreakDuration ?? 15}
            onModeChange={handleModeChange}
          />

          {/* Drag surface: the digits only, so the mode pills and buttons stay
              plain controls. The whole cluster moves with it. */}
          <div
            onPointerDown={e => dragControls.start(e)}
            onDoubleClick={() => { tx.set(0); ty.set(0); prefs.setTimerPos(0, 0) }}
            title="Drag to move · double-click to reset"
            className="cursor-grab touch-none active:cursor-grabbing"
            // zoom (not transform: scale) so the layout around the digits
            // grows and shrinks with them instead of overlapping the controls.
            style={{ zoom: timerScale / 100 }}
          >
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
        </motion.div>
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
        timerScale={timerScale}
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
