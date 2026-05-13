"use client"

import { usePathname, useRouter } from "next/navigation"
import { useEffect, useState, useMemo, useCallback } from "react"
import dynamic from "next/dynamic"
import { useTimer } from "@/hooks/use-timer"
import { useKeyboardShortcuts } from "@/hooks/use-keyboard-shortcuts"
import { trpc } from "@/lib/trpc"
import { TimerDisplay } from "@/components/timer/timer-display"
import { FlipCountdown } from "@/components/timer/flip-countdown"
import { TimerControls } from "@/components/timer/timer-controls"
import { SessionBadge } from "@/components/timer/session-badge"
import { Greeting } from "@/components/layout/greeting"
import type { TimerMode } from "@/hooks/use-timer"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import {
  Maximize2,
  Volume2,
  VolumeX,
  Wind,
  FlipHorizontal,
  Zap,
  PictureInPicture2,
  LayoutGrid,
  CalendarDays,
  BarChart3,
  Leaf,
  Cog
} from "lucide-react"
import { usePipTimer } from "@/hooks/use-pip-timer"
import { useFullscreen } from "@/hooks/use-fullscreen"
import { type TimerTheme, getSeasonalTheme } from "@/lib/themes"
import { TimerTools } from "@/components/timer/timer-tools"
import { TaskPanel } from "@/components/layout/task-panel"
import { useAmbientSounds } from "@/hooks/use-ambient-sounds"

const FocusMode = dynamic(() => import("@/components/timer/focus-mode").then(m => ({ default: m.FocusMode })), { ssr: false })
const BreathingExercise = dynamic(() => import("@/components/timer/breathing-exercise").then(m => ({ default: m.BreathingExercise })), { ssr: false })



export function TimerDashboard() {
  const router = useRouter()
  const [focusMode, setFocusMode] = useState(false)
  const [muted, setMuted] = useState(false)
  const [breathingOpen, setBreathingOpen] = useState(false)
  const [displayStyle, setDisplayStyle] = useState<"circle" | "flip">("circle")

  const { data: settings } = trpc.settings.get.useQuery(undefined, {
    staleTime: 60_000,
  })
  const utils = trpc.useUtils()
  const updateSettings = trpc.settings.update.useMutation({
    onSuccess: () => utils.settings.get.invalidate(),
  })
  const { data: tasksData } = trpc.tasks.list.useInfiniteQuery({ limit: 200 }, { getNextPageParam: (p) => p.nextCursor })
  const tasks = useMemo(() => tasksData?.pages.flatMap(p => p.items) ?? [], [tasksData])

  const timerTheme = (settings?.timerTheme ?? "default") as TimerTheme
  const effectiveTheme = timerTheme === "seasonal" ? getSeasonalTheme() : timerTheme

  const {
    timeRemaining,
    elapsed,
    mode,
    timerStyle,
    setTimerStyle,
    setMode,
    setDuration,
    isRunning,
    linkedTaskId,
    setLinkedTaskId,
    start,
    pause,
    reset,
    skip,
    stop,
  } = useTimer()

  const totalTime =
    mode === "work" ? (settings?.workDuration ?? 25) * 60 :
    mode === "short_break" ? (settings?.shortBreakDuration ?? 5) * 60 :
    (settings?.longBreakDuration ?? 15) * 60

  const linkedTask = tasks.find(t => t.id === linkedTaskId)

  const { isFullscreen, toggleFullscreen, isSupported: fullscreenSupported } = useFullscreen()

  const { isPipOpen, togglePip, isSupported: pipSupported } = usePipTimer({
    timeRemaining,
    mode,
    isRunning,
    taskTitle: linkedTask?.title,
    onStart: start,
    onPause: pause,
    onReset: reset,
    onSkip: skip,
  })

  useKeyboardShortcuts({
    onStart: isRunning ? pause : start,
    onReset: reset,
    onSkip: skip,
    onToggleFocus: () => setFocusMode(f => !f),
    onToggleMute: () => setMuted(m => !m),
  })

  useAmbientSounds(muted)

  useEffect(() => {
    if (isRunning) return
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
  }, [isRunning])

  return (
    <div className="relative min-h-screen">
      {!focusMode && (
        <div className="fixed top-8 left-8 z-30">
          <Greeting />
        </div>
      )}
      {!focusMode && (
        <div className="flex flex-col items-center justify-center gap-14 p-8 min-h-screen">
          {/* Linked Task Name */}
          {linkedTask && (
            <div className="flex items-center gap-2 -mb-10 text-white/60">
              <div className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
              <span className="text-sm truncate max-w-60">{linkedTask.title}</span>
            </div>
          )}
          {/* Main Timer Display - Huge & Immersive */}
          <div>
            {displayStyle === "circle" ? (
              <TimerDisplay
                timeRemaining={timeRemaining}
                totalTime={totalTime}
                mode={mode}
                isStopwatch={timerStyle === "stopwatch"}
                elapsed={elapsed}
                theme={effectiveTheme}
              />
            ) : (
              <FlipCountdown
                timeRemaining={timeRemaining}
                totalTime={totalTime}
                mode={mode}
                isStopwatch={timerStyle === "stopwatch"}
                elapsed={elapsed}
                theme={effectiveTheme}
              />
            )}
          </div>

          {/* Controls - Minimal & Modern */}
          <div className="flex flex-col items-center gap-10">
            <TimerControls
              isRunning={isRunning}
              isStopwatch={timerStyle === "stopwatch"}
              onStart={start}
              onPause={pause}
              onReset={reset}
              onSkip={skip}
              onToggleStyle={() => setTimerStyle(s => s === "countdown" ? "stopwatch" : "countdown")}
            />

            <div className="flex items-center gap-2">
              {([
                { key: "work", label: "Focus" },
                { key: "short_break", label: "Short" },
                { key: "long_break", label: "Long" },
              ] as const).map(m => (
                <Button
                  key={m.key}
                  variant={mode === m.key ? "default" : "outline"}
                  size="sm"
                  className="text-xs rounded-full px-4"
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
                  {m.label}
                </Button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Master Control Pill — bottom right */}
      <div className="fixed bottom-8 right-8 z-40 flex items-center gap-3">
        {/* Navigation Pill */}
        <div className="flex items-center gap-1 px-2 py-1.5 rounded-2xl bg-black/45 backdrop-blur-2xl border border-white/10 shadow-2xl">
          <TaskPanel 
            linkedTaskId={linkedTaskId}
            onSelectTask={setLinkedTaskId}
          />
          <div className="w-px h-6 bg-white/10 mx-1" />
          <Button
            variant="ghost"
            size="icon"
            className="h-10 w-10 rounded-xl text-white/70 hover:text-white hover:bg-white/10 transition-all"
            onClick={() => router.push("/board")}
            title="Board"
          >
            <LayoutGrid className="h-5 w-5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-10 w-10 rounded-xl text-white/70 hover:text-white hover:bg-white/10 transition-all"
            onClick={() => router.push("/calendar")}
            title="Calendar"
          >
            <CalendarDays className="h-5 w-5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-10 w-10 rounded-xl text-white/70 hover:text-white hover:bg-white/10 transition-all"
            onClick={() => router.push("/stats")}
            title="Stats"
          >
            <BarChart3 className="h-5 w-5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-10 w-10 rounded-xl text-white/70 hover:text-white hover:bg-white/10 transition-all"
            onClick={() => router.push("/garden")}
            title="Garden"
          >
            <Leaf className="h-5 w-5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-10 w-10 rounded-xl text-white/70 hover:text-white hover:bg-white/10 transition-all"
            onClick={() => router.push("/settings")}
            title="Settings"
          >
            <Cog className="h-5 w-5" />
          </Button>
        </div>

        {/* Actions Pill */}
        <div className="flex items-center gap-2 px-2 py-1.5 rounded-2xl bg-black/45 backdrop-blur-2xl border border-white/10 shadow-2xl">
          <SessionBadge />
          <div className="w-px h-6 bg-white/10 mx-1" />
          <TimerTools
            muted={muted}
            onToggleMute={() => setMuted(m => !m)}
            displayStyle={displayStyle}
            onToggleDisplayStyle={() => setDisplayStyle(s => s === "circle" ? "flip" : "circle")}
            onOpenBreathing={() => setBreathingOpen(true)}
            currentTheme={settings?.timerTheme ?? "default"}
            onThemeChange={(theme) => updateSettings.mutate({ timerTheme: theme as TimerTheme })}
          />
          <div className="w-px h-6 bg-white/10 mx-1" />
          {fullscreenSupported && (
            <Button
              variant="ghost"
              size="icon"
              className={`h-10 w-10 rounded-xl transition-all ${isFullscreen ? "text-white bg-white/20" : "text-white/70 hover:text-white hover:bg-white/10"}`}
              onClick={toggleFullscreen}
              title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
            >
              <Maximize2 className="h-5 w-5" />
            </Button>
          )}
          {pipSupported && (
            <Button
              variant="ghost"
              size="icon"
              className={`h-10 w-10 rounded-xl transition-all ${isPipOpen ? "text-white bg-white/20" : "text-white/70 hover:text-white hover:bg-white/10"}`}
              onClick={togglePip}
              title={isPipOpen ? "Close PIP" : "Picture in Picture"}
            >
              <PictureInPicture2 className="h-5 w-5" />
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
        isStopwatch={timerStyle === "stopwatch"}
        taskTitle={linkedTask?.title}
        theme={effectiveTheme}
        backgroundId={settings?.backgroundId}
        customBackgroundUrl={settings?.customBackgroundUrl}
        elapsed={elapsed}
        onStart={start}
        onPause={pause}
        onReset={reset}
        onSkip={skip}
        onToggleStyle={() => setTimerStyle(s => s === "countdown" ? "stopwatch" : "countdown")}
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
    </div>
  )
}
