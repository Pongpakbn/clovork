"use client"

import { useState } from "react"
import { useMemo } from "react"
import { useTimer } from "@/hooks/use-timer"
import { useKeyboardShortcuts } from "@/hooks/use-keyboard-shortcuts"
import { trpc } from "@/lib/trpc"
import { TimerDisplay } from "@/components/timer/timer-display"
import { FlipCountdown } from "@/components/timer/flip-countdown"
import { TimerControls } from "@/components/timer/timer-controls"
import { TaskSelector } from "@/components/timer/task-selector"
import { SessionBadge } from "@/components/timer/session-badge"
import { TemplateList } from "@/components/timer/template-list"
import { SoundMixer } from "@/components/timer/sound-mixer"
import { StreakDisplay } from "@/components/timer/streak-display"
import { DailyGoal } from "@/components/timer/daily-goal"
import { FocusMode } from "@/components/timer/focus-mode"
import { BreathingExercise } from "@/components/timer/breathing-exercise"
import { BreakSuggestions } from "@/components/timer/break-suggestions"
import type { TimerMode } from "@/hooks/use-timer"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Maximize2, Volume2, VolumeX, Wind, FlipHorizontal, Zap } from "lucide-react"
import { type TimerTheme, getSeasonalTheme } from "@/lib/themes"

export default function TimerPage() {
  const [focusMode, setFocusMode] = useState(false)
  const [muted, setMuted] = useState(false)
  const [breathingOpen, setBreathingOpen] = useState(false)
  const [displayStyle, setDisplayStyle] = useState<"circle" | "flip">("circle")

  const { data: settings } = trpc.settings.get.useQuery(undefined, {
    staleTime: Infinity,
  })
  const utils = trpc.useUtils()
  const updateSettings = trpc.settings.update.useMutation({
    onSuccess: () => utils.settings.get.invalidate(),
  })
  const { data: tasksData } = trpc.tasks.list.useInfiniteQuery({ limit: 200 }, { getNextPageParam: (p) => p.nextCursor })
  const tasks = useMemo(() => tasksData?.pages.flatMap(p => p.items) ?? [], [tasksData])

  const timerTheme = (settings?.timerTheme ?? "default") as TimerTheme
  const effectiveTheme = timerTheme === "seasonal" ? getSeasonalTheme() : timerTheme

  const handleStartFromTemplate = (type: "work" | "short_break" | "long_break", durationMinutes: number) => {
    setMode(type as TimerMode)
    setDuration(durationMinutes * 60)
  }

  const PRESETS = [
    { label: "25/5", work: 25, short: 5, long: 15 },
    { label: "50/10", work: 50, short: 10, long: 30 },
    { label: "90/20", work: 90, short: 20, long: 30 },
  ] as const

  const activePreset = settings
    ? PRESETS.find(p => settings.workDuration === p.work && settings.shortBreakDuration === p.short && settings.longBreakDuration === p.long)
    : null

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
  } = useTimer()

  const totalTime =
    mode === "work" ? (settings?.workDuration ?? 25) * 60 :
    mode === "short_break" ? (settings?.shortBreakDuration ?? 5) * 60 :
    (settings?.longBreakDuration ?? 15) * 60

  const linkedTask = tasks.find(t => t.id === linkedTaskId)

  useKeyboardShortcuts({
    onStart: isRunning ? pause : start,
    onReset: reset,
    onSkip: skip,
    onToggleFocus: () => setFocusMode(f => !f),
    onToggleMute: () => setMuted(m => !m),
  })

  return (
    <div className="relative h-full">
      {/* Main timer area */}
      <div className="flex flex-col items-center justify-center gap-6 p-8 h-full">
        {/* Streak */}
        <StreakDisplay />
        <DailyGoal />

        {/* Quick presets */}
        <div className="flex items-center gap-2">
          <Zap className="h-4 w-4 text-muted-foreground" />
          {PRESETS.map(p => (
            <Button
              key={p.label}
              variant={activePreset?.label === p.label ? "default" : "outline"}
              size="sm"
              className="gap-1 text-xs"
              disabled={isRunning}
              onClick={() => {
                updateSettings.mutate({
                  workDuration: p.work,
                  shortBreakDuration: p.short,
                  longBreakDuration: p.long,
                })
              }}
            >
              {p.label}
            </Button>
          ))}
        </div>

        {/* Timer display toggle */}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setDisplayStyle(s => s === "circle" ? "flip" : "circle")}
          className="gap-2"
        >
          <FlipHorizontal className="h-4 w-4" />
          {displayStyle === "circle" ? "Flip" : "Circle"} Style
        </Button>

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


        <TimerControls
          isRunning={isRunning}
          isStopwatch={timerStyle === "stopwatch"}
          onStart={start}
          onPause={pause}
          onReset={reset}
          onSkip={skip}
          onToggleStyle={() => setTimerStyle(s => s === "countdown" ? "stopwatch" : "countdown")}
        />

        <TemplateList onStart={handleStartFromTemplate} />

        {/* Break suggestions shown when on a break */}
        {!isRunning && (mode === "short_break" || mode === "long_break") && (
          <BreakSuggestions mode={mode} />
        )}

        <div className="mt-2">
          <p className="text-sm text-muted-foreground mb-2 text-center">
            Working on something?
          </p>
          <TaskSelector
            value={linkedTaskId}
            onChange={setLinkedTaskId}
            disabled={isRunning}
          />
        </div>

        {/* Action buttons row */}
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setBreathingOpen(true)}
            className="gap-2"
          >
            <Wind className="h-4 w-4" />
            Breathing
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setFocusMode(true)}
            className="gap-2"
          >
            <Maximize2 className="h-4 w-4" />
            Focus (F)
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setMuted(m => !m)}
            className="gap-2"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            {muted ? "Unmute (M)" : "Mute (M)"}
          </Button>
        </div>

        {/* Sound mixer - always visible */}
        <div className="w-full max-w-sm">
          <SoundMixer muted={muted} />
        </div>
      </div>

      {/* Session log badge - top right corner */}
      <SessionBadge />

      {/* Focus Mode overlay */}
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
        onStart={start}
        onPause={pause}
        onReset={reset}
        onSkip={skip}
      />

      {/* Breathing Exercise Dialog */}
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
