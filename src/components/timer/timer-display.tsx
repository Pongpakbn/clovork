"use client"

import { splitClock } from "@/lib/utils"

interface TimerDisplayProps {
  timeRemaining: number
}

export function TimerDisplay({
  timeRemaining,
}: TimerDisplayProps) {
  const [displayMinutes, displaySeconds] = splitClock(timeRemaining)
  const minutesRemaining = Math.floor(timeRemaining / 60)

  return (
    <>
      <span
        className="text-[4rem] sm:text-[8rem] md:text-[12rem] leading-none font-bold font-mono tabular-nums text-foreground"
        aria-hidden="true"
      >
        {displayMinutes}:{displaySeconds}
      </span>
      {/* Announce once per minute, not on every tick — a per-second live
          region would spam screen readers. */}
      <span className="sr-only" role="status">
        {minutesRemaining > 0
          ? `${minutesRemaining} minute${minutesRemaining === 1 ? "" : "s"} remaining`
          : "Less than a minute remaining"}
      </span>
    </>
  )
}
