"use client"

import { useState, useEffect } from "react"
import FlipClockCountdown from "@leenguyen/react-flip-clock-countdown"
import "@leenguyen/react-flip-clock-countdown/dist/index.css"
import { type TimerTheme } from "@/lib/themes"

interface FlipCountdownProps {
  timeRemaining: number
  totalTime: number
  mode: "work" | "short_break" | "long_break"
  elapsed?: number
  theme?: TimerTheme
  isRunning?: boolean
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
  elapsed = 0,
  theme = "default",
  isRunning = true,
}: FlipCountdownProps) {
  const [mounted, setMounted] = useState(false)
  const [, setTick] = useState(0)

  useEffect(() => { setMounted(true) }, [])

  // Keep target date in sync when paused so the internal countdown doesn't drift
  useEffect(() => {
    if (isRunning) return
    const id = setInterval(() => setTick(t => t + 1), 250)
    return () => clearInterval(id)
  }, [isRunning])

  if (!mounted) return null

  const accent = THEME_ACCENT_MAP[theme] ?? THEME_ACCENT_MAP.default

  const targetDate = Date.now() + timeRemaining * 1000

  const digitTextColor = !["sakura"].includes(theme) ? "#ffffff" : "#1a1a2e"

  return (
    <FlipClockCountdown
          to={targetDate}
          renderMap={[false, false, true, true]}
          showLabels={true}
          showSeparators={true}
          duration={0.5}
          digitBlockStyle={{
            width: 120,
            height: 160,
            backgroundColor: accent.digit,
            borderRadius: 16,
            color: digitTextColor,
            fontSize: 100,
            fontWeight: 700,
          }}
          labelStyle={{
            fontSize: 18,
            color: accent.label,
            textTransform: "uppercase",
            marginTop: 10,
          }}
          separatorStyle={{
            color: accent.separator,
            size: 20,
          }}
          dividerStyle={{
            color: "transparent",
          }}
    />
  )
}
