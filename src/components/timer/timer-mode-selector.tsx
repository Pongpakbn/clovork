"use client"

import { Button } from "@/components/ui/button"

interface TimerModeSelectorProps {
  mode: "work" | "short_break" | "long_break"
  isRunning: boolean
  workDuration: number
  shortBreakDuration: number
  longBreakDuration: number
  onModeChange: (mode: "work" | "short_break" | "long_break", durationSeconds: number) => void
}

const MODES = [
  { key: "work" as const, label: "Focus", durationKey: "workDuration" as const },
  { key: "short_break" as const, label: "Short", durationKey: "shortBreakDuration" as const },
  { key: "long_break" as const, label: "Long", durationKey: "longBreakDuration" as const },
]

export function TimerModeSelector({
  mode,
  isRunning,
  workDuration,
  shortBreakDuration,
  longBreakDuration,
  onModeChange,
}: TimerModeSelectorProps) {
  const durations = { workDuration, shortBreakDuration, longBreakDuration }

  return (
    <div className="flex items-center gap-3">
      {MODES.map(m => {
        const mins = durations[m.durationKey]
        return (
          <Button
            key={m.key}
            variant={mode === m.key ? "default" : "outline"}
            size="sm"
            className="text-sm rounded-full px-6 py-2 h-10"
            onClick={() => {
              const secs = m.key === "work" ? workDuration * 60
                : m.key === "short_break" ? shortBreakDuration * 60
                : longBreakDuration * 60
              onModeChange(m.key, secs)
            }}
          >
            {m.label} {mins}m
          </Button>
        )
      })}
    </div>
  )
}
