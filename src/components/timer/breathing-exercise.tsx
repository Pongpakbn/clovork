"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Play, Pause, RotateCcw } from "lucide-react"
import { toast } from "sonner"
import { playAlarm, playBreathCue } from "@/lib/audio"
import { cn } from "@/lib/utils"
import { BreathingCat } from "@/components/timer/breathing-cat"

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

const CIRCLE_MIN = 64
const CIRCLE_MAX = 180

function scaleForPhase(p: BreathPhase, prog: number): number {
  if (p === "idle") return 0
  if (p === "inhale") return CIRCLE_MIN + (CIRCLE_MAX - CIRCLE_MIN) * prog
  if (p === "hold")   return CIRCLE_MAX
  if (p === "exhale") return CIRCLE_MAX - (CIRCLE_MAX - CIRCLE_MIN) * prog
  return 0
}

// Gentle haptic per phase transition — longer buzz on the exhale release.
// Only fires where the Vibration API exists (mostly mobile).
function vibrate(phase: BreathPhase): void {
  if (phase === "idle") return
  if (typeof navigator === "undefined" || !("vibrate" in navigator)) return
  const ms = phase === "inhale" ? 30 : phase === "hold" ? 20 : 50
  navigator.vibrate?.(ms)
}

export function BreathingExercise({
  defaultCycles = 4,
  onComplete,
}: BreathingExerciseProps) {
  const [phase, setPhase] = useState<BreathPhase>("idle")
  const [secondsLeft, setSecondsLeft] = useState(0)
  const [cycle, setCycle] = useState(1)
  const [totalCycles, setTotalCycles] = useState(defaultCycles)
  const [scale, setScale] = useState(0)
  const [isPaused, setIsPaused] = useState(false)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const totalCyclesRef = useRef(defaultCycles)
  const onCompleteRef = useRef(onComplete)
  const secondsLeftRef = useRef(0)
  const phaseRef = useRef<BreathPhase>("idle")
  const cycleRef = useRef(1)
  const unmountedRef = useRef(false)
  const runPhaseRef = useRef<((phaseIndex: number, cycleNum: number, startSeconds?: number) => void) | undefined>(undefined)

  const currentPhaseDef = PHASES.find(p => p.phase === phase)
  // 0 = exhaled, 1 = fully inhaled: the circle's old size, normalised.
  const breath = scale > 0 ? (scale - CIRCLE_MIN) / (CIRCLE_MAX - CIRCLE_MIN) : 0

  // Keep refs in sync with props
  useEffect(() => { onCompleteRef.current = onComplete }, [onComplete])

  const clearBreathing = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
  }, [])

  const runPhase = useCallback((phaseIndex: number, cycleNum: number, startSeconds?: number) => {
    if (unmountedRef.current) return
    // Guard: clear any leftover interval before starting a new one
    if (intervalRef.current) clearBreathing()
    const def = PHASES[phaseIndex]
    const secondsAtStart = startSeconds ?? def.seconds
    // Anchor remaining time to the wall clock instead of accumulating -1 per
    // tick — background-tab throttling would otherwise stretch phases and fire
    // the closing gong late (same approach as use-timer.ts).
    const phaseStart = Date.now() - (def.seconds - secondsAtStart) * 1000
    phaseRef.current = def.phase
    setPhase(def.phase)
    secondsLeftRef.current = secondsAtStart
    setSecondsLeft(secondsAtStart)
    const initialProg = (def.seconds - secondsAtStart) / def.seconds
    setScale(scaleForPhase(def.phase, initialProg))

    // Sound + haptic cue at each fresh phase start so the exercise guides
    // eyes-closed breathing, not just the on-screen animation. Skipped on
    // resume (startSeconds is set) since the user already knows the phase.
    if (startSeconds === undefined) {
      playBreathCue(def.phase).catch((err) => console.error("[breathing] cue failed:", err))
      vibrate(def.phase)
    }

    intervalRef.current = setInterval(() => {
      if (unmountedRef.current) { clearBreathing(); return }
      const seconds = Math.max(0, secondsAtStart - Math.floor((Date.now() - phaseStart) / 1000))
      const prog = (def.seconds - seconds) / def.seconds
      setScale(scaleForPhase(def.phase, prog))
      secondsLeftRef.current = seconds
      setSecondsLeft(seconds)

      if (seconds <= 0) {
        clearBreathing()
        const nextPhaseIndex = phaseIndex + 1
        if (nextPhaseIndex < PHASES.length) {
          runPhaseRef.current?.(nextPhaseIndex, cycleNum)
        } else {
          // Cycle complete
          if (cycleNum >= totalCyclesRef.current) {
            phaseRef.current = "idle"
            setPhase("idle")
            setScale(0)
            cycleRef.current = 1
            setCycle(1)
            setIsPaused(false)
            playAlarm("gong").catch((err) => console.error("[breathing] Audio playback failed:", err))
            toast.success("Breathing exercise complete! Feel refreshed.")
            onCompleteRef.current?.()
          } else {
            cycleRef.current = cycleNum + 1
            setCycle(cycleNum + 1)
            runPhaseRef.current?.(0, cycleNum + 1)
          }
        }
      }
    }, 1000)
  }, [clearBreathing])

  useEffect(() => { runPhaseRef.current = runPhase }, [runPhase])

  const start = () => {
    totalCyclesRef.current = defaultCycles
    setTotalCycles(defaultCycles)
    cycleRef.current = 1
    setCycle(1)
    setIsPaused(false)
    runPhase(0, 1)
  }

  const pause = () => {
    clearBreathing()
    setIsPaused(true)
  }

  const resume = () => {
    setIsPaused(false)
    const phaseIndex = PHASES.findIndex(p => p.phase === phaseRef.current)
    if (phaseIndex >= 0) {
      runPhase(phaseIndex, cycleRef.current, secondsLeftRef.current)
    }
  }

  const reset = () => {
    clearBreathing()
    phaseRef.current = "idle"
    setPhase("idle")
    secondsLeftRef.current = 0
    setSecondsLeft(0)
    setScale(0)
    cycleRef.current = 1
    setCycle(1)
    setIsPaused(false)
  }

  useEffect(() => {
    // Reset on (re)mount so the unmount guard isn't left "true" after React
    // StrictMode's mount → unmount → remount cycle in dev, which would make
    // runPhase bail out and the Start button do nothing.
    unmountedRef.current = false
    return () => {
      unmountedRef.current = true
      clearBreathing()
    }
  }, [clearBreathing])

  const resetButton = (
    <Button
      variant="outline"
      size="icon"
      className="h-12 w-12 rounded-full"
      onClick={reset}
      aria-label="Reset"
    >
      <RotateCcw className="h-5 w-5" />
    </Button>
  )

  return (
    <div className="flex flex-col items-center gap-6">
      {/* Phase label */}
      <p
        className={cn(
          "text-2xl font-semibold uppercase tracking-widest transition-all duration-300",
          phase === "idle" && "text-muted-foreground"
        )}
        style={{ color: isPaused ? undefined : currentPhaseDef?.color }}
      >
        {isPaused ? "Paused" : phase === "idle" ? "Ready" : currentPhaseDef?.label}
      </p>

      {/* The cat breathes with the exercise: its body follows the same 0..1 curve the circle used. */}
      <div className="relative flex w-64 flex-col items-center">
        <div className="relative flex h-64 w-64 items-center justify-center">
        {/* The ring grows on the inhale, holds, and shrinks on the exhale: the easy-to-follow cue. */}
        <div
          className="breath-ring absolute top-1/2 left-1/2 h-64 w-64 rounded-full"
          style={{
            transform: `translate(-50%, -50%) scale(${0.6 + 0.4 * breath})`,
            transition: "transform 1s linear, opacity 1s linear, border-color 0.5s",
            border: `2px solid ${phase === "idle" ? "var(--border)" : currentPhaseDef?.color}`,
            background: phase === "idle" ? "transparent" : `radial-gradient(circle, ${currentPhaseDef?.color}22, transparent 72%)`,
            opacity: isPaused ? 0.35 : 1,
          }}
        />
        <BreathingCat
          breath={breath}
          className="relative h-52 w-52 text-foreground"
        />
        </div>
        <span
          className="relative mt-2 h-8 text-2xl font-light tabular-nums"
          style={{ color: currentPhaseDef?.color }}
        >
          {phase !== "idle" ? secondsLeft : ""}
        </span>
      </div>

      {/* Cycle counter */}
      <p className="text-sm text-muted-foreground">
        Cycle {cycle} / {totalCycles}
      </p>

      {/* Controls */}
      <div className="flex items-center gap-3">
        {phase === "idle" && !isPaused ? (
          <Button size="lg" onClick={start} className="gap-2 rounded-full px-8">
            <Play className="h-5 w-5" /> Start
          </Button>
        ) : isPaused ? (
          <>
            {resetButton}
            <Button
              size="lg"
              className="gap-2 rounded-full px-8"
              onClick={resume}
            >
              <Play className="h-5 w-5" /> Resume
            </Button>
          </>
        ) : (
          <>
            {resetButton}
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
