"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Play, Pause, RotateCcw } from "lucide-react"
import { toast } from "sonner"
import { playAlarm } from "@/lib/audio"
import { cn } from "@/lib/utils"

type BreathPhase = "inhale" | "hold" | "exhale" | "idle"

interface BreathingExerciseProps {
  defaultCycles?: number
  onComplete?: () => void
}

const PHASES = [
  { phase: "inhale" as BreathPhase, label: "Breathe In", seconds: 4, color: "#60a5fa" },
  { phase: "hold"   as BreathPhase, label: "Hold",      seconds: 7, color: "#a78bfa" },
  { phase: "exhale" as BreathPhase, label: "Breathe Out", seconds: 8, color: "#34d399" },
]

const CIRCLE_MIN = 80
const CIRCLE_MAX = 220

export function BreathingExercise({
  defaultCycles = 4,
  onComplete,
}: BreathingExerciseProps) {
  const [phase, setPhase] = useState<BreathPhase>("idle")
  const [secondsLeft, setSecondsLeft] = useState(0)
  const [cycle, setCycle] = useState(1)
  const [totalCycles, setTotalCycles] = useState(defaultCycles)
  const [scale, setScale] = useState(0)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const totalCyclesRef = useRef(defaultCycles)
  const onCompleteRef = useRef(onComplete)

  const currentPhaseDef = PHASES.find(p => p.phase === phase)
  const progress = currentPhaseDef && secondsLeft < currentPhaseDef.seconds
    ? (currentPhaseDef.seconds - secondsLeft) / currentPhaseDef.seconds
    : 0

  const scaleForPhase = (p: BreathPhase, prog: number) => {
    if (p === "idle") return 0
    if (p === "inhale") return CIRCLE_MIN + (CIRCLE_MAX - CIRCLE_MIN) * prog
    if (p === "hold")   return CIRCLE_MAX
    if (p === "exhale") return CIRCLE_MAX - (CIRCLE_MAX - CIRCLE_MIN) * prog
    return 0
  }

  // Keep refs in sync with props/state
  useEffect(() => { onCompleteRef.current = onComplete }, [onComplete])

  const clearBreathing = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
  }, [])

  const runPhase = useCallback((phaseIndex: number, cycleNum: number) => {
    const def = PHASES[phaseIndex]
    setPhase(def.phase)
    setSecondsLeft(def.seconds)
    setScale(scaleForPhase(def.phase, 0))

    clearBreathing()
    intervalRef.current = setInterval(() => {
      setSecondsLeft(prev => {
        const newVal = prev - 1
        const prog = (def.seconds - newVal) / def.seconds
        setScale(scaleForPhase(def.phase, prog))

        if (newVal <= 0) {
          clearBreathing()
          const nextPhaseIndex = phaseIndex + 1
          if (nextPhaseIndex < PHASES.length) {
            runPhase(nextPhaseIndex, cycleNum)
          } else {
            // Cycle complete
            if (cycleNum >= totalCyclesRef.current) {
              // All done
              setPhase("idle")
              setScale(0)
              setCycle(1)
              playAlarm("gong").catch(() => {})
              toast.success("Breathing exercise complete! Feel refreshed.")
              setTimeout(() => onCompleteRef.current?.(), 0)
            } else {
              setCycle(c => c + 1)
              runPhase(0, cycleNum + 1)
            }
          }
          return 0
        }
        return newVal
      })
    }, 1000)
  }, [clearBreathing, scaleForPhase])

  const start = () => {
    totalCyclesRef.current = defaultCycles
    setTotalCycles(defaultCycles)
    setCycle(1)
    runPhase(0, 1)
  }

  const pause = () => {
    clearBreathing()
    setPhase("idle")
  }

  const reset = () => {
    clearBreathing()
    setPhase("idle")
    setSecondsLeft(0)
    setScale(0)
    setCycle(1)
  }

  useEffect(() => {
    return clearBreathing
  }, [clearBreathing])

  return (
    <div className="flex flex-col items-center gap-6">
      {/* Phase label */}
      <p
        className={cn(
          "text-2xl font-semibold uppercase tracking-widest transition-all duration-300",
          phase === "idle" && "text-muted-foreground"
        )}
        style={{ color: currentPhaseDef?.color }}
      >
        {phase === "idle" ? "Ready" : currentPhaseDef?.label}
      </p>

      {/* Animated circle */}
      <div className="relative flex items-center justify-center w-64 h-64">
        {/* Outer ring glow */}
        {phase !== "idle" && (
          <div
            className="absolute rounded-full transition-all duration-1000 ease-in-out"
            style={{
              width: scale + 20,
              height: scale + 20,
              background: `radial-gradient(circle, ${currentPhaseDef?.color}22, transparent)`,
              opacity: 0.5,
            }}
          />
        )}
        {/* Main circle */}
        <div
          className="rounded-full flex items-center justify-center transition-all duration-1000 ease-in-out"
          style={{
            width: scale || CIRCLE_MIN,
            height: scale || CIRCLE_MIN,
            background: phase === "idle"
              ? "var(--muted)"
              : `radial-gradient(circle, ${currentPhaseDef?.color}33, ${currentPhaseDef?.color}11)`,
            border: `3px solid ${phase === "idle" ? "var(--border)" : currentPhaseDef?.color}`,
            minWidth: CIRCLE_MIN,
            minHeight: CIRCLE_MIN,
          }}
        >
          {phase !== "idle" && (
            <span
              className="text-4xl font-bold font-mono tabular-nums"
              style={{ color: currentPhaseDef?.color }}
            >
              {secondsLeft}
            </span>
          )}
        </div>
      </div>

      {/* Cycle counter */}
      <p className="text-sm text-muted-foreground">
        Cycle {cycle} / {totalCycles}
      </p>

      {/* Controls */}
      <div className="flex items-center gap-3">
        {phase === "idle" ? (
          <Button size="lg" onClick={start} className="gap-2 rounded-full px-8">
            <Play className="h-5 w-5" /> Start
          </Button>
        ) : (
          <>
            <Button
              variant="outline"
              size="icon"
              className="h-12 w-12 rounded-full"
              onClick={reset}
            >
              <RotateCcw className="h-5 w-5" />
            </Button>
            <Button
              size="lg"
              className="gap-2 rounded-full px-8"
              onClick={pause}
            >
              <Pause className="h-5 w-5" /> Pause
            </Button>
          </>
        )}
      </div>

      {/* Technique description */}
      <p className="text-xs text-muted-foreground text-center max-w-xs">
        4-7-8 breathing: Inhale 4s · Hold 7s · Exhale 8s
        <br />Each cycle = 19 seconds · 4 cycles = ~76 seconds
      </p>
    </div>
  )
}
