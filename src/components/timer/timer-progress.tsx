"use client"

import Image from "next/image"
import { cn } from "@/lib/utils"
import { MASCOT_OPTIONS } from "@/lib/mascots"

interface TimerProgressProps {
  timeRemaining: number
  totalTime: number
  mode: "work" | "short_break" | "long_break"
  isRunning?: boolean
  mascot?: string
  customMascotUrl?: string
}

export function TimerProgress({ timeRemaining, totalTime, mode, isRunning, mascot, customMascotUrl }: TimerProgressProps) {
  const progress = totalTime > 0 ? ((totalTime - timeRemaining) / totalTime) * 100 : 0
  const mascotSrc = mascot === "custom" && customMascotUrl
    ? customMascotUrl
    : MASCOT_OPTIONS.find(m => m.id === mascot)?.src ?? "/img/mario-yoshi.gif"

  const colorClass =
    mode === "work" ? "bg-primary" :
    mode === "short_break" ? "bg-emerald-500" :
    "bg-blue-500"

  const isNearEnd = progress > 80
  const showMascot = isRunning && progress > 0 && mascotSrc

  return (
    <div className="w-full max-w-xs mx-auto mt-4">
      <div className="relative h-10">
        {showMascot && (
          <Image
            src={mascotSrc}
            alt="mascot"
            width={50}
            height={50}
            className="absolute bottom-0 transition-all duration-300 ease-linear drop-shadow-sm"
            style={{
              left: `${Math.min(progress, 97)}%`,
              width: "50px",
              height: "50px",
              marginLeft: "-20px",
            }}
          />
        )}
      </div>
      <div className="h-1.5 bg-muted rounded-full overflow-hidden">
        <div
          className={cn(
            "h-full rounded-full transition-all duration-300 ease-linear",
            colorClass,
            isNearEnd && "animate-pulse"
          )}
          style={{ width: `${Math.min(progress, 100)}%` }}
        />
      </div>
    </div>
  )
}
