import { cn } from "@/lib/utils"
import type { TimerMode } from "@/lib/timer-persistence"

const MODE_LABELS: Record<TimerMode, string> = {
  work: "Focus Time",
  short_break: "Short Break",
  long_break: "Long Break",
}

/** Names the current mode above the digits, on the timer page and in Focus Mode alike. */
export function TimerModeLabel({ mode, className }: { mode: TimerMode; className: string }) {
  return (
    <span className={cn("text-xs font-semibold uppercase tracking-[0.25em] text-center", className)}>
      {MODE_LABELS[mode]}
    </span>
  )
}
