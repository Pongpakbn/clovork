"use client"

import { useEffect, useState } from "react"
import { createPortal } from "react-dom"
import { FlipTimer } from "@/components/timer/flip-timer"
import { TimerDisplay } from "@/components/timer/timer-display"
import { DailySessions } from "@/components/timer/daily-sessions"
import { TimerControls } from "@/components/timer/timer-controls"
import { TimerProgress } from "./timer-progress"
import { AnimatedBackground } from "./animated-background"
import { Button } from "@/components/ui/button"
import { X, Volume2, VolumeX } from "lucide-react"
import { isFocusInOtherDialog, useModalA11y } from "@/hooks/use-modal-a11y"
import type { TimerThemeType } from "@/lib/themes"
import type { TimerMode } from "@/lib/timer-persistence"

interface FocusModeProps {
  open: boolean
  onClose: () => void
  timeRemaining: number
  totalTime: number
  mode: TimerMode
  onModeChange: (mode: TimerMode) => void
  isRunning: boolean
  displayStyle: "circle" | "flip"
  completedSessions: number
  backgroundId?: string | null
  customBackgroundUrl?: string | null
  mascot?: string
  customMascotUrl?: string
  timerTheme?: TimerThemeType
  timerScale?: number // percent
  onStart: () => void
  onPause: () => void
  onReset: () => void
  onSkip: () => void
  muted?: boolean
  onToggleMute?: () => void
}

const MOTIVATIONAL_MESSAGES = [
  "You've got this!",
  "Stay focused, stay strong.",
  "One pomodoro at a time.",
  "Deep work in progress.",
  "Make it count!",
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
  onModeChange,
  isRunning,
  displayStyle,
  completedSessions,
  backgroundId,
  customBackgroundUrl,
  mascot,
  customMascotUrl,
  timerTheme = "default",
  timerScale = 100,
  onStart,
  onPause,
  onReset,
  onSkip,
  muted = false,
  onToggleMute,
}: FocusModeProps) {
  // Pick a fresh message each time the overlay opens (the component stays
  // mounted, so a mount-time pick would freeze it for the app's lifetime).
  const [message, setMessage] = useState(pickMessage)
  const [prevOpen, setPrevOpen] = useState(open)
  if (prevOpen !== open) {
    setPrevOpen(open)
    if (open) setMessage(pickMessage())
  }

  // Focus trap + initial focus + restore-on-close — aria-modal="true" below
  // asserts modality that must actually hold for assistive tech.
  // Initial focus on the overlay itself, not its first button: Space must
  // reach the Start/Pause shortcut, not press "Exit Focus Mode".
  const dialogRef = useModalA11y(open, { focusContainer: true })

  useEffect(() => {
    if (!open) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isFocusInOtherDialog(dialogRef.current)) onClose()
    }
    // Capture: runs before a dialog on top (the breathing exercise) closes and gives up the focus.
    window.addEventListener("keydown", handleKey, true)
    return () => window.removeEventListener("keydown", handleKey, true)
  }, [open, onClose, dialogRef])

  if (!open) return null

  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Focus mode"
      // The timer's own keyboard shortcuts stay live inside this overlay
      // (see use-keyboard-shortcuts isInOverlayTarget).
      data-allow-shortcuts=""
      tabIndex={-1}
      className="fixed inset-0 z-50 overflow-y-auto bg-background/90 backdrop-blur-3xl outline-none"
    >
      <div className="absolute inset-0 opacity-40">
        <AnimatedBackground backgroundId={backgroundId} customUrl={customBackgroundUrl} isRunning={isRunning} />
      </div>

      <Button
        variant="ghost"
        size="sm"
        onClick={onClose}
        className="absolute top-6 right-6 z-20 gap-2 text-muted-foreground"
      >
        <X className="h-4 w-4" />
        Exit Focus Mode
      </Button>

      <div className="relative z-10 flex min-h-full flex-col items-center justify-center gap-6 px-4 pt-20 pb-8 text-center sm:gap-8">
      <div className="flex flex-col items-center gap-8" style={{ zoom: timerScale / 100 }}>
        {displayStyle === "circle" ? (
          <TimerDisplay timeRemaining={timeRemaining} mode={mode} onModeChange={onModeChange} timerTheme={timerTheme} />
        ) : (
          <FlipTimer
            timeRemaining={timeRemaining}
            mode={mode}
            onModeChange={onModeChange}
            isRunning={isRunning}
            timerTheme={timerTheme}
          />
        )}

        <TimerProgress timeRemaining={timeRemaining} totalTime={totalTime} isRunning={isRunning} mascot={mascot} customMascotUrl={customMascotUrl} timerTheme={timerTheme} />
      </div>

      <p className="text-xl font-medium text-muted-foreground">
        {message}
      </p>

      <TimerControls
        isRunning={isRunning}
        onStart={onStart}
        onPause={onPause}
        onReset={onReset}
        onSkip={onSkip}
      />

      <DailySessions completedSessions={completedSessions} />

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
