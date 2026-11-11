"use client"

import Image from "next/image"
import { cn } from "@/lib/utils"
import { MASCOT_OPTIONS } from "@/lib/mascots"
import { getTimerTheme, type TimerThemeType } from "@/lib/themes"

interface TimerProgressProps {
  timeRemaining: number
  totalTime: number
  isRunning?: boolean
  mascot?: string
  customMascotUrl?: string
  timerTheme?: TimerThemeType
}

export function TimerProgress({ timeRemaining, totalTime, isRunning, mascot, customMascotUrl, timerTheme = "default" }: TimerProgressProps) {
  const progress = totalTime > 0 ? ((totalTime - timeRemaining) / totalTime) * 100 : 0
  const mascotSrc = mascot === "custom" && customMascotUrl
    ? customMascotUrl
    : MASCOT_OPTIONS.find(m => m.id === mascot)?.src ?? "/img/mario-yoshi.gif"

  const theme = getTimerTheme(timerTheme)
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
            // Mascots are GIFs (nothing to optimize) and a custom one can be
            // on any host — the optimizer only serves remotePatterns hosts,
            // so optimized custom mascots rendered as broken images.
            unoptimized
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
        {/* scaleX, not width: animating width runs layout every frame for
            300ms each tick, right when the flip clock needs the main thread. */}
        <div
          className={cn(
            "h-full w-full origin-left rounded-full transition-transform duration-300 ease-linear",
            isNearEnd && "animate-pulse"
          )}
          style={{
            transform: `scaleX(${Math.min(progress, 100) / 100})`,
            backgroundColor: theme.progress,
          }}
        />
      </div>
    </div>
  )
}
