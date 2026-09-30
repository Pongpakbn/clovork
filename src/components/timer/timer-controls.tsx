"use client"

import { memo } from "react"
import { Button } from "@/components/ui/button"
import { Play, Pause, RotateCcw, SkipForward } from "lucide-react"

interface TimerControlsProps {
  isRunning: boolean
  onStart: () => void
  onPause: () => void
  onReset: () => void
  onSkip: () => void
}

// Memoized: every callback comes from useTimer with a stable identity (the
// remainder is snapshotted through a ref there), so the per-second tick
// doesn't re-render these buttons.
export const TimerControls = memo(function TimerControls({
  isRunning,
  onStart,
  onPause,
  onReset,
  onSkip,
}: TimerControlsProps) {
  return (
    <div className="flex items-center gap-3">
      <Button
        size="lg"
        className="h-16 w-32 rounded-full text-lg font-semibold bg-foreground text-background shadow-lg hover:bg-foreground/90 transition-transform active:scale-95"
        onClick={isRunning ? onPause : onStart}
      >
        {isRunning ? (
          <span className="flex items-center gap-2">
            <Pause className="h-5 w-5" /> Pause
          </span>
        ) : (
          <span className="flex items-center gap-2">
            <Play className="h-5 w-5" /> Start
          </span>
        )}
      </Button>

      <Button
        variant="outline"
        size="icon"
        onClick={onReset}
        className="h-12 w-12 rounded-full"
        title="Reset (R)"
        aria-label="Reset"
      >
        <RotateCcw className="h-5 w-5" />
      </Button>

      <Button
        variant="outline"
        size="icon"
        onClick={onSkip}
        className="h-12 w-12 rounded-full"
        title="Skip to next session (S)"
        aria-label="Skip"
      >
        <SkipForward className="h-5 w-5" />
      </Button>
    </div>
  )
})
