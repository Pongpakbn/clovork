"use client"

import dynamic from "next/dynamic"

const BreathingExercise = dynamic(() => import("@/components/timer/breathing-exercise").then(m => ({ default: m.BreathingExercise })), {
  ssr: false,
  loading: () => (
    <div role="status" className="flex h-[388px] items-center justify-center text-xs text-[#9aada3] sm:h-[420px]">
      Preparing your moment…
    </div>
  ),
})

export function FocusSection({ onComplete }: { onComplete?: () => void }) {
  return <BreathingExercise onComplete={onComplete} />
}
