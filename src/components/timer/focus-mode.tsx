"use client"

import { useEffect, useState } from "react"
import { TimerDisplay } from "@/components/timer/timer-display"
import { TimerControls } from "@/components/timer/timer-controls"
import { StreakDisplay } from "./streak-display"
import { Button } from "@/components/ui/button"
import { X } from "lucide-react"

interface FocusModeProps {
  open: boolean
  onClose: () => void
  timeRemaining: number
  totalTime: number
  mode: "work" | "short_break" | "long_break"
  isRunning: boolean
  taskTitle?: string | null
  theme?: string
  isStopwatch?: boolean
  onStart: () => void
  onPause: () => void
  onReset: () => void
  onSkip: () => void
  onToggleStyle?: () => void
}

const MOTIVATIONAL_MESSAGES = [
  "You've got this! 💪",
  "Stay focused, stay strong.",
  "One pomodoro at a time.",
  "Deep work in progress.",
  "Make it count! ✨",
]

function pickMessage() {
  return MOTIVATIONAL_MESSAGES[Math.floor(Math.random() * MOTIVATIONAL_MESSAGES.length)]
}

export function FocusMode({
  open,
  onClose,
  timeRemaining,
  totalTime,
  mode,
  isRunning,
  taskTitle,
  theme = "default",
  onStart,
  onPause,
  onReset,
  onSkip,
}: FocusModeProps) {
  const [message] = useState(() => pickMessage())

  useEffect(() => {
    if (!open) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("keydown", handleKey)
    return () => window.removeEventListener("keydown", handleKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 bg-background/95 backdrop-blur-sm flex flex-col items-center justify-center gap-8">
      {/* Close button */}
      <Button
        variant="ghost"
        size="sm"
        onClick={onClose}
        className="absolute top-6 right-6 gap-2 text-muted-foreground"
      >
        <X className="h-4 w-4" />
        Exit Focus Mode
      </Button>

      {/* Task name */}
      {taskTitle && (
        <p className="text-lg text-muted-foreground font-medium tracking-wide">
          {taskTitle}
        </p>
      )}

      {/* Timer */}
      <TimerDisplay
        timeRemaining={timeRemaining}
        totalTime={totalTime}
        mode={mode}
        theme={theme as "default" | "midnight" | "sakura" | "forest" | "ocean" | "sunset"}
      />

      {/* Streak */}
      <StreakDisplay className="text-base" />

      {/* Motivational message */}
      <p className="text-xl font-medium text-muted-foreground">
        {message}
      </p>

      {/* Controls */}
      <TimerControls
        isRunning={isRunning}
        isStopwatch={false}
        onStart={onStart}
        onPause={onPause}
        onReset={onReset}
        onSkip={onSkip}
        onToggleStyle={() => {}}
      />
    </div>
  )
}
