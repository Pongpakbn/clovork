"use client"

import { useEffect, useState, useMemo, useCallback } from "react"
import { useRouter } from "next/navigation"
import dynamic from "next/dynamic"
import { useTimer } from "@/hooks/use-timer"
import { useKeyboardShortcuts } from "@/hooks/use-keyboard-shortcuts"
import { useAuth } from "@/components/providers"
import { trpc } from "@/lib/trpc"

import { TimerDisplay } from "@/components/timer/timer-display"
import { FlipCountdown } from "@/components/timer/flip-countdown"
import { TimerControls } from "@/components/timer/timer-controls"
import { SessionBadge } from "@/components/timer/session-badge"
import { StreakDisplay } from "@/components/timer/streak-display"
import { TodayFocus } from "@/components/timer/today-focus"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import {
  Maximize2,
  PictureInPicture2,
  CalendarDays,
  BarChart3,
  Cog,
  BellOff,
  UserPlus,
  Download
} from "lucide-react"
import { usePipTimer } from "@/hooks/use-pip-timer"
import { useFullscreen } from "@/hooks/use-fullscreen"
import { type TimerTheme, getSeasonalTheme } from "@/lib/themes"
import { getBackgroundUrl } from "@/components/timer/animated-background"
import { TimerTools } from "@/components/timer/timer-tools"
import { TaskPanel } from "@/components/layout/task-panel"
import { TaskPromptDialog } from "@/components/timer/task-prompt-dialog"
import { SessionNoteDialog } from "@/components/timer/session-note-dialog"
import { BreakSuggestions } from "@/components/timer/break-suggestions"
import { TimerProgress } from "@/components/timer/timer-progress"
import { WeeklyInsight } from "@/components/timer/weekly-insight"
import { useAmbientSounds } from "@/hooks/use-ambient-sounds"
import { useInstallPrompt } from "@/hooks/use-install-prompt"

const FocusMode = dynamic(() => import("@/components/timer/focus-mode").then(m => ({ default: m.FocusMode })), { ssr: false })
const BreathingExercise = dynamic(() => import("@/components/timer/breathing-exercise").then(m => ({ default: m.BreathingExercise })), { ssr: false })



export function TimerDashboard() {
  const router = useRouter()
  const { isGuest } = useAuth()
  const [focusMode, setFocusMode] = useState(false)
  const [muted, setMuted] = useState(false)
  const [breathingOpen, setBreathingOpen] = useState(false)
  const [displayStyle, setDisplayStyle] = useState<"circle" | "flip">("circle")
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
    {
      getNextPageParam: (p) => p.nextCursor,
      enabled: !isGuest,
    }
  )
  const tasks = useMemo(() => tasksData?.pages.flatMap(p => p.items) ?? [], [tasksData])

  const timerTheme = (settings?.timerTheme ?? "default") as TimerTheme
  const effectiveTheme = timerTheme === "seasonal" ? getSeasonalTheme() : timerTheme

  const {
    timeRemaining,
    elapsed,
    mode,
    setMode,
    setDuration,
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
  } = useTimer({
    isGuest,
    onSessionComplete: (sessionId) => {
      setCompletedSessionId(sessionId)
      if (isGuest) return
      const freq = settings?.sessionNoteFrequency ?? "occasionally"
      if (freq === "off") return
      if (freq === "always") { setNoteDialogOpen(true); return }
      // "occasionally": show on first session of the day, then ~every 4th
      const todayCount = todaySessions.filter(s => s.completed && s.type === "work").length
      if (todayCount <= 1 || todayCount % 4 === 0) {
        setNoteDialogOpen(true)
      }
    }
  })

  const totalTime = useMemo(() =>
    mode === "work" ? (settings?.workDuration ?? 25) * 60 :
    mode === "short_break" ? (settings?.shortBreakDuration ?? 5) * 60 :
    (settings?.longBreakDuration ?? 15) * 60
  , [mode, settings?.workDuration, settings?.shortBreakDuration, settings?.longBreakDuration])

  const linkedTask = tasks.find(t => t.id === linkedTaskId)

  const pipBackgroundUrl = getBackgroundUrl(settings?.backgroundId, settings?.customBackgroundUrl)

  const { isFullscreen, toggleFullscreen, isSupported: fullscreenSupported } = useFullscreen()

  // Define handleStart before hooks that use it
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

  const { isPipOpen, togglePip, isSupported: pipSupported } = usePipTimer({
    timeRemaining,
    mode,
    isRunning,
    taskTitle: linkedTask?.title,
    backgroundUrl: pipBackgroundUrl,
    onStart: handleStart,
    onPause: pause,
    onReset: reset,
    onSkip: skip,
  })

  useKeyboardShortcuts({
    onStart: isRunning ? pause : handleStart,
    onReset: reset,
    onSkip: skip,
    onToggleFocus: () => setFocusMode(f => !f),
    onToggleMute: () => setMuted(m => !m),
  })

  useAmbientSounds(muted, isGuest)

  useEffect(() => {
    if (isRunning) return
    if (isGuest || settings?.notifyIdleReminder === false) return
    const timer = setTimeout(() => {
      if ("Notification" in window && Notification.permission === "granted") {
        new Notification("Ready to focus?", {
          body: "You've been idle for a while. Start a pomodoro session!",
          icon: "/icon.svg",
          tag: "poromodo-idle",
        })
      }
    }, 5 * 60 * 1000)
    return () => clearTimeout(timer)
  }, [isRunning, isGuest, settings?.notifyIdleReminder])

  return (
    <div className="relative min-h-screen" id="timer-main">
      {!focusMode && (
        <div className="fixed top-8 left-8 z-30 space-y-3">
          <TodayFocus />
        </div>
      )}

      {/* Break Suggestions - top right during break */}
      {!focusMode && mode !== "work" && (
        <div className="fixed top-8 right-8 z-30">
          <BreakSuggestions mode={mode as "short_break" | "long_break"} />
        </div>
      )}

      {/* Streak Counter - top right during work */}
      {!focusMode && !isGuest && mode === "work" && (
        <div className="fixed top-8 right-8 z-30">
          <StreakDisplay />
        </div>
      )}

      {!focusMode && (
        <div className="flex flex-col items-center justify-center gap-14 p-8 min-h-screen">
          {/* Linked Task Name */}
          {linkedTask && (
            <div className="flex items-center gap-2 -mb-10 text-muted-foreground">
              <div className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
              <span className="text-sm truncate max-w-60">{linkedTask.title}</span>
            </div>
          )}
          {/* Mode Selection */}
          <div className="flex items-center gap-3">
            {([
              { key: "work", label: "Focus", mins: settings?.workDuration ?? 25 },
              { key: "short_break", label: "Short", mins: settings?.shortBreakDuration ?? 5 },
              { key: "long_break", label: "Long", mins: settings?.longBreakDuration ?? 15 },
            ] as const).map(m => (
              <Button
                key={m.key}
                variant={mode === m.key ? "default" : "outline"}
                size="sm"
                className="text-sm rounded-full px-6 py-2 h-10"
                onClick={() => {
                  if (isRunning) {
                    stop()
                  }
                  setMode(m.key)
                  const secs = m.key === "work" ? (settings?.workDuration ?? 25) * 60
                    : m.key === "short_break" ? (settings?.shortBreakDuration ?? 5) * 60
                    : (settings?.longBreakDuration ?? 15) * 60
                  setDuration(secs)
                }}
              >
                {m.label} {m.mins}m
              </Button>
            ))}
          </div>


          {/* Main Timer Display - Huge & Immersive */}
          <div>
            {displayStyle === "circle" ? (
              <TimerDisplay
                timeRemaining={timeRemaining}
                totalTime={totalTime}
                mode={mode}
                elapsed={elapsed}
                theme={effectiveTheme}
              />
            ) : (
              <FlipCountdown
                timeRemaining={timeRemaining}
                totalTime={totalTime}
                mode={mode}
                elapsed={elapsed}
                theme={effectiveTheme}
                isRunning={isRunning}
              />
            )}
            <TimerProgress timeRemaining={timeRemaining} totalTime={totalTime} mode={mode} />
          </div>


          {/* Controls - Minimal & Modern */}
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

      {/* Master Control Pill — bottom right */}
      <div className="fixed bottom-8 right-8 z-40 flex items-center gap-3">
        {/* Navigation Pill */}
        <div className="flex items-center gap-1 px-2 py-1.5 rounded-2xl bg-background/60 backdrop-blur-2xl border border-border shadow-2xl">
          {!isGuest && (
            <TaskPanel
              linkedTaskId={linkedTaskId}
              onSelectTask={setLinkedTaskId}
            />
          )}
          {!isGuest && <div className="w-px h-6 bg-border mx-1" />}
          {!isGuest && (
            <>
              <Button
                variant="ghost"
                size="icon"
                className="h-11 w-11 rounded-xl text-muted-foreground hover:text-foreground hover:bg-accent transition-all"
                onClick={() => router.push("/calendar")}
                aria-label="Calendar"
              >
                <CalendarDays className="h-5 w-5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-11 w-11 rounded-xl text-muted-foreground hover:text-foreground hover:bg-accent transition-all"
                onClick={() => router.push("/stats")}
                aria-label="Statistics"
              >
                <BarChart3 className="h-5 w-5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-11 w-11 rounded-xl text-muted-foreground hover:text-foreground hover:bg-accent transition-all"
                onClick={() => router.push("/settings")}
                aria-label="Settings"
              >
                <Cog className="h-5 w-5" />
              </Button>
            </>
          )}
          {isGuest && (
            <Button
              variant="ghost"
              size="sm"
              className="h-11 rounded-xl text-xs font-medium text-primary hover:text-primary hover:bg-primary/10 transition-all"
              onClick={() => router.push("/register")}
            >
              <UserPlus className="h-4 w-4 mr-1.5" />
              Sign Up
            </Button>
          )}
        </div>

        {/* Actions Pill */}
        <div className="flex items-center gap-2 px-2 py-1.5 rounded-2xl bg-background/60 backdrop-blur-2xl border border-border shadow-2xl">
          {!isGuest && <SessionBadge />}
          <div className="w-px h-6 bg-border mx-1" />
          <TimerTools
            muted={muted}
            onToggleMute={() => setMuted(m => !m)}
            displayStyle={displayStyle}
            onToggleDisplayStyle={() => setDisplayStyle(s => s === "circle" ? "flip" : "circle")}
            onOpenBreathing={() => setBreathingOpen(true)}
            isGuest={isGuest}
          />
          {typeof window !== "undefined" && "Notification" in window && Notification.permission === "denied" && settings?.notificationsEnabled && (
            <div title="Notifications are blocked. Enable them in your browser settings.">
              <BellOff className="h-4 w-4 text-orange-500" />
            </div>
          )}
          <div className="w-px h-6 bg-border mx-1" />
          {fullscreenSupported && (
            <Button
              variant="ghost"
              size="icon"
              className={`h-11 w-11 rounded-xl transition-all ${isFullscreen ? "text-foreground bg-accent" : "text-muted-foreground hover:text-foreground hover:bg-accent"}`}
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
            >
              <Maximize2 className="h-5 w-5" />
            </Button>
          )}
          {pipSupported && (
            <Button
              variant="ghost"
              size="icon"
              className={`h-11 w-11 rounded-xl transition-all ${isPipOpen ? "text-foreground bg-accent" : "text-muted-foreground hover:text-foreground hover:bg-accent"}`}
              onClick={togglePip}
              aria-label={isPipOpen ? "Close Picture in Picture" : "Picture in Picture"}
            >
              <PictureInPicture2 className="h-5 w-5" />
            </Button>
          )}
          {isInstallable && (
            <Button
              variant="ghost"
              size="icon"
              className="h-11 w-11 rounded-xl text-muted-foreground hover:text-foreground hover:bg-accent transition-all"
              onClick={promptInstall}
              aria-label="Install App"
            >
              <Download className="h-5 w-5" />
            </Button>
          )}
        </div>
      </div>



      <FocusMode
        open={focusMode}
        onClose={() => setFocusMode(false)}
        timeRemaining={timeRemaining}
        totalTime={totalTime}
        mode={mode}
        isRunning={isRunning}
        taskTitle={linkedTask?.title}
        theme={effectiveTheme}
        backgroundId={settings?.backgroundId}
        customBackgroundUrl={settings?.customBackgroundUrl}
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
