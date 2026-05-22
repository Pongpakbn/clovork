"use client"

import { useEffect, useState } from "react"
import { createPortal } from "react-dom"
import { FlipTimer } from "@/components/timer/flip-timer"
import { TimerControls } from "@/components/timer/timer-controls"
import { StreakDisplay } from "./streak-display"
import { TimerProgress } from "./timer-progress"
import { AnimatedBackground } from "./animated-background"
import { Button } from "@/components/ui/button"
import { X, Volume2, VolumeX } from "lucide-react"

interface FocusModeProps {
  open: boolean
  onClose: () => void
  timeRemaining: number
  totalTime: number
  mode: "work" | "short_break" | "long_break"
  isRunning: boolean
  taskTitle?: string | null
  theme?: string
  backgroundId?: string | null
  customBackgroundUrl?: string | null
  elapsed?: number
  onStart: () => void
  onPause: () => void
  onReset: () => void
  onSkip: () => void
  muted?: boolean
  onToggleMute?: () => void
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
  backgroundId,
  customBackgroundUrl,
  elapsed = 0,
  onStart,
  onPause,
  onReset,
  onSkip,
  muted = false,
  onToggleMute,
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

  return createPortal(
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-8 bg-background/90 backdrop-blur-3xl">
      {/* Immersive background - subtle when in focus mode */}
      <div className="absolute inset-0 opacity-40">
        <AnimatedBackground backgroundId={backgroundId} customUrl={customBackgroundUrl} isRunning={isRunning} />
      </div>

      {/* Content layer */}
      <div className="relative z-10 flex flex-col items-center justify-center gap-8">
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
      <FlipTimer
        timeRemaining={timeRemaining}
        totalTime={totalTime}
        mode={mode}
        theme={theme as "default" | "midnight" | "sakura" | "forest" | "ocean" | "sunset" | "seasonal"}
        isRunning={isRunning}
      />

      {/* Progress */}
      <TimerProgress timeRemaining={timeRemaining} totalTime={totalTime} mode={mode} />

      {/* Streak */}
      <StreakDisplay className="text-base" />

      {/* Motivational message */}
      <p className="text-xl font-medium text-muted-foreground">
        {message}
      </p>

      {/* Controls */}
      <TimerControls
        isRunning={isRunning}
        onStart={onStart}
        onPause={onPause}
        onReset={onReset}
      />

      {/* Mute button */}
      <Button
        variant="ghost"
        size="sm"
        onClick={onToggleMute}
        className="gap-2 text-muted-foreground"
      >
        {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        {muted ? "Unmute" : "Mute"}
      </Button>
      </div>
    </div>,
    document.body
  )
}
