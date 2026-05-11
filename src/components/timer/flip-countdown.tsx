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

const THEME_ACCENT_MAP: Record<string, { bg: string; digit: string; label: string; separator: string }> = {
  default:  { bg: "#1a1a2e", digit: "#2a2a3a", label: "#a0a0b0", separator: "#ffffff40" },
  midnight: { bg: "#0f0a1e", digit: "#1e1035", label: "#c4b5fd", separator: "#8b5cf640" },
  sakura:   { bg: "#fce7f3", digit: "#fbcfe8", label: "#ec4899", separator: "#f472b640" },
  forest:   { bg: "#052e16", digit: "#14532d", label: "#86efac", separator: "#22c55e40" },
  ocean:    { bg: "#082f49", digit: "#0c4a6e", label: "#7dd3fc", separator: "#38bdf840" },
  sunset:   { bg: "#431407", digit: "#7c2d12", label: "#fdba74", separator: "#f9731640" },
  seasonal: { bg: "#1a1a2e", digit: "#2a2a3a", label: "#a0a0b0", separator: "#ffffff40" },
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
  const accent = THEME_ACCENT_MAP[theme] ?? THEME_ACCENT_MAP.default

  const targetSeconds = isStopwatch ? elapsed : timeRemaining
  const targetDate = Date.now() + targetSeconds * 1000

  const isDark = !["sakura"].includes(theme)
  const digitTextColor = isDark ? "#ffffff" : "#1a1a2e"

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

      <div className="p-4 rounded-2xl" style={{ background: accent.bg }}>
        <FlipClockCountdown
          to={targetDate}
          renderMap={[false, false, true, true]}
          showLabels={true}
          showSeparators={true}
          duration={0.5}
          digitBlockStyle={{
            width: 80,
            height: 110,
            backgroundColor: accent.digit,
            borderRadius: 12,
            color: digitTextColor,
            fontSize: 68,
            fontWeight: 700,
          }}
          labelStyle={{
            fontSize: 14,
            color: accent.label,
            textTransform: "uppercase",
            marginTop: 8,
          }}
          separatorStyle={{
            color: accent.separator,
            size: 14,
          }}
          dividerStyle={{
            color: "transparent",
          }}
        />
      </div>
    </div>
  )
}
