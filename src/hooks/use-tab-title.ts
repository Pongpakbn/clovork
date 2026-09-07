"use client"

import { useEffect } from "react"
import { BASE_TITLE, tabTitleFor } from "@/lib/tab-title"

export function useTabTitle(
  timeRemaining: number,
  totalTime: number,
  mode: "work" | "short_break" | "long_break",
  isRunning: boolean,
) {
  useEffect(() => {
    document.title = tabTitleFor(timeRemaining, totalTime, mode, isRunning)
    return () => { document.title = BASE_TITLE }
  }, [timeRemaining, totalTime, mode, isRunning])
}
