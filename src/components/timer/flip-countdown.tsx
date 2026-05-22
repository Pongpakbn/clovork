"use client"

import { useState, useEffect } from "react"
import FlipClockCountdown from "@leenguyen/react-flip-clock-countdown"
import "@leenguyen/react-flip-clock-countdown/dist/index.css"

interface FlipCountdownProps {
  timeRemaining: number
  totalTime: number
  mode: "work" | "short_break" | "long_break"
  elapsed?: number
  isRunning?: boolean
}

const THEME_ACCENT = { bg: "#1a1a2e", digit: "#2a2a3a", label: "#a0a0b0", separator: "#ffffff40" }

export function FlipCountdown({
  timeRemaining,
  totalTime,
  mode,
  elapsed = 0,
  isRunning = true,
}: FlipCountdownProps) {
  const [mounted, setMounted] = useState(false)
  const [, setTick] = useState(0)

  useEffect(() => { setMounted(true) }, [])

  useEffect(() => {
    if (isRunning) return
    const id = setInterval(() => setTick(t => t + 1), 250)
    return () => clearInterval(id)
  }, [isRunning])

  if (!mounted) return null

  const targetDate = Date.now() + timeRemaining * 1000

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
            backgroundColor: THEME_ACCENT.digit,
            borderRadius: 16,
            color: "#ffffff",
            fontSize: 100,
            fontWeight: 700,
          }}
          labelStyle={{
            fontSize: 18,
            color: THEME_ACCENT.label,
            textTransform: "uppercase",
            marginTop: 10,
          }}
          separatorStyle={{
            color: THEME_ACCENT.separator,
            size: 20,
          }}
          dividerStyle={{
            color: "transparent",
          }}
    />
  )
}
