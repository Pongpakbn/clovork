"use client"

interface TimerDisplayProps {
  timeRemaining: number
  totalTime: number
  mode: "work" | "short_break" | "long_break"
  elapsed?: number
}

export function TimerDisplay({
  timeRemaining,
  mode,
}: TimerDisplayProps) {
  const displayMinutes = Math.floor(timeRemaining / 60)
  const displaySeconds = timeRemaining % 60

  return (
    <span
      className="text-[4rem] sm:text-[8rem] md:text-[12rem] leading-none font-bold font-mono tabular-nums text-foreground"
      aria-live="polite"
      aria-label={`${displayMinutes} minutes ${displaySeconds} seconds remaining`}
    >
      {String(displayMinutes).padStart(2, "0")}:{String(displaySeconds).padStart(2, "0")}
    </span>
  )
}
