"use client"

import { useEffect, useState, useMemo, useCallback } from "react"
import dynamic from "next/dynamic"
import { useTimer } from "@/hooks/use-timer"
import { useKeyboardShortcuts } from "@/hooks/use-keyboard-shortcuts"
import { useAuth } from "@/components/providers"
import { trpc } from "@/lib/trpc"

import { TimerDisplay } from "@/components/timer/timer-display"
import { FlipTimer } from "@/components/timer/flip-timer"
import { TimerControls } from "@/components/timer/timer-controls"
import { StreakDisplay } from "@/components/timer/streak-display"
import { TodayFocus } from "@/components/timer/today-focus"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { TimerModeSelector } from "@/components/timer/timer-mode-selector"
import { TimerControlPill } from "@/components/timer/timer-control-pill"
import { getBackgroundUrl } from "@/components/timer/animated-background"
import { TaskPromptDialog } from "@/components/timer/task-prompt-dialog"
import { SessionNoteDialog } from "@/components/timer/session-note-dialog"
import { BreakSuggestions } from "@/components/timer/break-suggestions"
import { TimerProgress } from "@/components/timer/timer-progress"
import { SessionQuote } from "@/components/timer/session-quote"
import { useAmbientSounds } from "@/hooks/use-ambient-sounds"
import { useInstallPrompt } from "@/hooks/use-install-prompt"
import { usePipTimer } from "@/hooks/use-pip-timer"
import { useFullscreen } from "@/hooks/use-fullscreen"

const FocusMode = dynamic(() => import("@/components/timer/focus-mode").then(m => ({ default: m.FocusMode })), { ssr: false })
const BreathingExercise = dynamic(() => import("@/components/timer/breathing-exercise").then(m => ({ default: m.BreathingExercise })), { ssr: false })

const DISPLAY_STYLE_KEY = "poromodo_display_style"

function loadDisplayStyle(): "circle" | "flip" {
  if (typeof window === "undefined") return "circle"
  try {
    const stored = localStorage.getItem(DISPLAY_STYLE_KEY)
    if (stored === "flip" || stored === "circle") return stored
  } catch {}
  return "circle"
}

export function TimerDashboard() {
  const { isGuest } = useAuth()
  const [focusMode, setFocusMode] = useState(false)
  const [muted, setMuted] = useState(false)
  const [breathingOpen, setBreathingOpen] = useState(false)
  const [displayStyle, setDisplayStyle] = useState<"circle" | "flip">("circle")

  useEffect(() => { setDisplayStyle(loadDisplayStyle()) }, [])
  const [taskPromptOpen, setTaskPromptOpen] = useState(false)
  const [noteDialogOpen, setNoteDialogOpen] = useState(false)
  const [completedSessionId, setCompletedSessionId] = useState<string | null>(null)
  const { isInstallable, promptInstall } = useInstallPrompt()

  const { data: settings } = trpc.settings.get.useQuery(undefined, {
    staleTime: 60_000,
    enabled: !isGuest,
  })

  const { data: todaySessions = [] } = trpc.sessions.listToday.useQuery(undefined, {
    enabled: !isGuest,
  })

  const { data: tasksData } = trpc.tasks.list.useInfiniteQuery(
    { limit: 200 },
    { getNextPageParam: (p) => p.nextCursor, enabled: !isGuest }
  )
  const tasks = useMemo(() => tasksData?.pages.flatMap(p => p.items) ?? [], [tasksData])

  const {
    timeRemaining, elapsed, mode, setMode, setDuration,
    isRunning, linkedTaskId, setLinkedTaskId, linkedTagId, setLinkedTagId,
    start, pause, reset, skip, stop,
  } = useTimer({
    isGuest,
    onSessionComplete: (sessionId) => {
      setCompletedSessionId(sessionId)
      if (isGuest) return
      const freq = settings?.sessionNoteFrequency ?? "occasionally"
      if (freq === "off") return
      if (freq === "always") { setNoteDialogOpen(true); return }
      const todayCount = todaySessions.filter(s => s.completed && s.type === "work").length
      if (todayCount <= 1 || todayCount % 4 === 0) {
        setNoteDialogOpen(true)
      }
    },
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

  const linkedTask = tasks.find(t => t.id === linkedTaskId)
  const pipBackgroundUrl = getBackgroundUrl(settings?.backgroundId, settings?.customBackgroundUrl)
  const { isFullscreen, toggleFullscreen, isSupported: fullscreenSupported, isFullscreenIdle } = useFullscreen()

  const handleStart = useCallback(() => {
    if (!isGuest && mode === "work" && !linkedTaskId && !isRunning) {
      setTaskPromptOpen(true)
    } else {
      start()
    }
  }, [mode, linkedTaskId, isRunning, start, isGuest])

  const handleSelectTaskAndStart = useCallback((taskId: string, tagId?: string | null) => {
    setLinkedTaskId(taskId)
    setLinkedTagId(tagId ?? null)
    setTaskPromptOpen(false)
    start(taskId)
  }, [setLinkedTaskId, setLinkedTagId, start])

  const handleModeChange = useCallback((newMode: "work" | "short_break" | "long_break", secs: number) => {
    if (isRunning) stop()
    setMode(newMode)
    setDuration(secs)
  }, [isRunning, stop, setMode, setDuration])

  const toggleDisplayStyle = useCallback(() => {
    setDisplayStyle(prev => {
      const next = prev === "circle" ? "flip" : "circle"
      try { localStorage.setItem(DISPLAY_STYLE_KEY, next) } catch {}
      return next
    })
  }, [])

  const { isPipOpen, togglePip, isSupported: pipSupported } = usePipTimer({
    timeRemaining, mode, isRunning,
    taskTitle: linkedTask?.title, backgroundUrl: pipBackgroundUrl,
    onStart: handleStart, onPause: pause, onReset: reset, onSkip: skip,
  })

  useKeyboardShortcuts({
    onStart: isRunning ? pause : handleStart,
    onReset: reset,
    onSkip: skip,
    onToggleFullscreen: toggleFullscreen,
    onTogglePip: togglePip,
  })

  useAmbientSounds(muted, isGuest)

  const notificationsBlocked = typeof window !== "undefined" && "Notification" in window && Notification.permission === "denied" && !!settings?.notificationsEnabled

  useEffect(() => {
    if (isRunning) return
    if (isGuest || settings?.notifyIdleReminder === false) return

    let idleTimer: ReturnType<typeof setTimeout>
    let repeatTimer: ReturnType<typeof setInterval>
    let activityDetected = false

    const resetIdle = () => {
      activityDetected = true
      clearTimeout(idleTimer)
      clearInterval(repeatTimer)
      scheduleIdleReminder()
    }

    const scheduleIdleReminder = () => {
      activityDetected = false
      idleTimer = setTimeout(() => {
        if (!activityDetected) {
          sendIdleNotification()
          repeatTimer = setInterval(() => {
            if (!activityDetected) sendIdleNotification()
            activityDetected = false
          }, 10 * 60 * 1000)
        }
      }, 5 * 60 * 1000)
    }

    const sendIdleNotification = () => {
      if ("Notification" in window && Notification.permission === "granted") {
        new Notification("Ready to focus?", {
          body: "You've been idle for a while. Start a pomodoro session!",
          icon: "/icon.svg",
          tag: "poromodo-idle",
        })
      }
    }

    scheduleIdleReminder()

    const events = ["mousemove", "keydown", "mousedown", "touchstart", "scroll"] as const
    events.forEach(e => window.addEventListener(e, resetIdle, { passive: true }))

    return () => {
      clearTimeout(idleTimer)
      clearInterval(repeatTimer)
      events.forEach(e => window.removeEventListener(e, resetIdle))
    }
  }, [isRunning, isGuest, settings?.notifyIdleReminder])

  return (
    <div className={`relative min-h-screen transition-opacity duration-1000 ${isFullscreenIdle ? "opacity-30" : ""}`} id="timer-main">
      <SessionQuote mode={mode} isRunning={isRunning} />
      {!focusMode && (
        <div className="hidden md:block fixed top-8 left-8 z-30 space-y-3">
          <TodayFocus />
        </div>
      )}

      {!focusMode && mode !== "work" && (
        <div className="hidden md:block fixed top-8 right-8 z-30">
          <BreakSuggestions mode={mode as "short_break" | "long_break"} />
        </div>
      )}

      {!focusMode && !isGuest && mode === "work" && (
        <div className="hidden md:block fixed top-8 right-8 z-30">
          <StreakDisplay />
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
        isGuest={isGuest}
        linkedTaskId={linkedTaskId}
        onSelectTask={setLinkedTaskId}
        muted={muted}
        onToggleMute={() => setMuted(m => !m)}
        displayStyle={displayStyle}
        onToggleDisplayStyle={toggleDisplayStyle}
        onOpenBreathing={() => setBreathingOpen(true)}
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
        taskTitle={linkedTask?.title}
        pomodorosCompleted={linkedTask?.pomodorosCompleted}
        pomodorosEstimate={linkedTask?.pomodorosEstimate}
        backgroundId={settings?.backgroundId}
        customBackgroundUrl={settings?.customBackgroundUrl}
        mascot={settings?.mascot ?? undefined}
        customMascotUrl={settings?.customMascotUrl ?? undefined}
        elapsed={elapsed}
        onStart={handleStart}
        onPause={pause}
        onReset={reset}
        onSkip={skip}
        muted={muted}
        onToggleMute={() => setMuted(m => !m)}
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

      {!isGuest && <TaskPromptDialog
        open={taskPromptOpen}
        onClose={() => setTaskPromptOpen(false)}
        onSelectTask={handleSelectTaskAndStart}
        onStartWithout={(tagId) => { setLinkedTagId(tagId ?? null); setTaskPromptOpen(false); start() }}
      />}

      {!isGuest && <SessionNoteDialog
        open={noteDialogOpen}
        onClose={() => setNoteDialogOpen(false)}
        sessionId={completedSessionId}
      />}
    </div>
  )
}
