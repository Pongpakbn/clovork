"use client"

import dynamic from "next/dynamic"

const BreathingExercise = dynamic(() => import("@/components/timer/breathing-exercise").then(m => ({ default: m.BreathingExercise })), { ssr: false })

export function FocusSection() {
  return <BreathingExercise />
}
