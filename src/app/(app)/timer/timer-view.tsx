"use client"

import dynamic from "next/dynamic"

// Loaded client-only: the dashboard derives its output from `settings`
// (localStorage — undefined on the server), so SSR would hydration-mismatch.
const TimerDashboard = dynamic(
  () => import("@/components/timer/timer-dashboard").then(m => ({ default: m.TimerDashboard })),
  { ssr: false, loading: () => <div className="relative min-h-screen" aria-hidden /> }
)

export function TimerView() {
  return <TimerDashboard />
}
