"use client"

import { memo } from "react"
import { Button } from "@/components/ui/button"

interface TimerModeSelectorProps {
  mode: "work" | "short_break" | "long_break"
  workDuration: number
  shortBreakDuration: number
  longBreakDuration: number
  onModeChange: (mode: "work" | "short_break" | "long_break") => void
}

const MODES = [
  { key: "work" as const, label: "Focus", durationKey: "workDuration" as const },
  { key: "short_break" as const, label: "Short", durationKey: "shortBreakDuration" as const },
  { key: "long_break" as const, label: "Long", durationKey: "longBreakDuration" as const },
]

// Memoized: props are stable across the timer's per-second re-renders, so the
// selector only re-renders when the mode or durations actually change.
export const TimerModeSelector = memo(function TimerModeSelector({
  mode,
  workDuration,
  shortBreakDuration,
  longBreakDuration,
  onModeChange,
}: TimerModeSelectorProps) {
  const durations = { workDuration, shortBreakDuration, longBreakDuration }

  return (
    <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
      {MODES.map(m => {
        const mins = durations[m.durationKey]
        return (
          <Button
            key={m.key}
            variant={mode === m.key ? "default" : "outline"}
            size="sm"
            className="text-xs sm:text-sm rounded-full px-4 sm:px-6 py-1.5 sm:py-2 h-8 sm:h-10"
            onClick={() => onModeChange(m.key)}
          >
            {m.label} {mins}m
          </Button>
        )
      })}
    </div>
  )
})
