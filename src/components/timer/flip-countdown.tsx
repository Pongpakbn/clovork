"use client"

import { useState, useEffect, useMemo } from "react"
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
  isRunning = true,
}: FlipCountdownProps) {
  const [mounted, setMounted] = useState(false)
  const [, setTick] = useState(0)

  // eslint-disable-next-line react-hooks/purity -- Date.now is necessary to compute the countdown target
  const targetDate = useMemo(() => Date.now() + timeRemaining * 1000, [timeRemaining])

  useEffect(() => { setMounted(true) }, [])

  useEffect(() => {
    if (isRunning) return
    const id = setInterval(() => setTick(t => t + 1), 250)
    return () => clearInterval(id)
  }, [isRunning])

  if (!mounted) return null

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
