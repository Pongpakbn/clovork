"use client"

import FlipClockCountdown from "@leenguyen/react-flip-clock-countdown"
import "@leenguyen/react-flip-clock-countdown/dist/index.css"
import { cn } from "@/lib/utils"
import { timerThemes, type TimerTheme } from "@/lib/themes"

interface FlipCountdownProps {
  timeRemaining: number
  totalTime: number
  mode: "work" | "short_break" | "long_break"
  isStopwatch?: boolean
  elapsed?: number
  theme?: TimerTheme
}

export function FlipCountdown({
  timeRemaining,
  totalTime,
  mode,
  isStopwatch = false,
  elapsed = 0,
  theme = "default",
}: FlipCountdownProps) {
  const themeColors = timerThemes[theme]

  // Convert seconds to target date for the countdown
  const targetSeconds = isStopwatch ? elapsed : timeRemaining
  const targetDate = Date.now() + targetSeconds * 1000

  const modeLabels: Record<string, string> = {
    work: "Focus",
    short_break: "Short Break",
    long_break: "Long Break",
  }

  return (
    <div className={cn("flex flex-col items-center gap-6", themeColors.bgGradient)}>
      <span className={cn("text-sm font-medium uppercase tracking-widest", themeColors.label)}>
        {modeLabels[mode]}
      </span>

      <div className="p-4 rounded-2xl" style={{ background: "#1a1a1a" }}>
        <FlipClockCountdown
          to={targetDate}
          renderMap={[false, true, true, true]}
          showLabels={true}
          showSeparators={true}
          duration={0.5}
          digitBlockStyle={{
            width: 56,
            height: 80,
            backgroundColor: "#2a2a2a",
            borderRadius: 8,
            color: "#ffffff",
            fontSize: 48,
            fontWeight: 700,
          }}
          labelStyle={{
            fontSize: 12,
            color: "rgba(255, 255, 255, 0.7)",
            textTransform: "uppercase",
            marginTop: 8,
          }}
          separatorStyle={{
            color: "rgba(255, 255, 255, 0.4)",
            size: 10,
          }}
          dividerStyle={{
            color: "transparent",
          }}
        />
      </div>
    </div>
  )
}
