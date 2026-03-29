"use client"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { Play, Pause, RotateCcw, SkipForward } from "lucide-react"

interface TimerControlsProps {
  isRunning: boolean
  onStart: () => void
  onPause: () => void
  onReset: () => void
  onSkip: () => void
}

export function TimerControls({
  isRunning,
  onStart,
  onPause,
  onReset,
  onSkip,
}: TimerControlsProps) {
  return (
    <div className="flex items-center gap-3">
      <Button
        variant="outline"
        size="icon"
        onClick={onReset}
        className="h-12 w-12 rounded-full"
        title="Reset"
      >
        <RotateCcw className="h-5 w-5" />
      </Button>

      <Button
        size="lg"
        className={cn(
          "h-16 w-32 rounded-full text-lg font-semibold shadow-md transition-transform active:scale-95",
          isRunning ? "bg-destructive hover:bg-destructive/90" : "bg-primary hover:bg-primary/90"
        )}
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
        onClick={onSkip}
        className="h-12 w-12 rounded-full"
        title="Skip"
      >
        <SkipForward className="h-5 w-5" />
      </Button>
    </div>
  )
}
