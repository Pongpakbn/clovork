"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Play, Pause, RotateCcw, Check, Volume2, VolumeX } from "lucide-react"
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
  { phase: "inhale" as BreathPhase, label: "Breathe in", shortLabel: "Inhale", seconds: 4, color: "#a5d5c1" },
  { phase: "hold"   as BreathPhase, label: "Hold gently", shortLabel: "Hold", seconds: 7, color: "#bad8c8" },
  { phase: "exhale" as BreathPhase, label: "Breathe out", shortLabel: "Exhale", seconds: 8, color: "#8dc9b2" },
]

const CIRCLE_MIN = 0.62
const CIRCLE_MAX = 1
const CYCLE_SECONDS = PHASES.reduce((sum, p) => sum + p.seconds, 0)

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
  const [hasCompleted, setHasCompleted] = useState(false)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const soundEnabledRef = useRef(true)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const totalCyclesRef = useRef(defaultCycles)
  const onCompleteRef = useRef(onComplete)
  const secondsLeftRef = useRef(0)
  const phaseRef = useRef<BreathPhase>("idle")
  const cycleRef = useRef(1)
  const unmountedRef = useRef(false)
  const runPhaseRef = useRef<((phaseIndex: number, cycleNum: number, startSeconds?: number) => void) | undefined>(undefined)

  const currentPhaseDef = PHASES.find(p => p.phase === phase)
  // 0 = exhaled, 1 = fully inhaled: the cat's body follows this curve.
  const breath = scale > 0 ? (scale - CIRCLE_MIN) / (CIRCLE_MAX - CIRCLE_MIN) : 0

  // Keep refs in sync with props
  useEffect(() => { onCompleteRef.current = onComplete }, [onComplete])
  useEffect(() => { soundEnabledRef.current = soundEnabled }, [soundEnabled])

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
      if (soundEnabledRef.current) {
        playBreathCue(def.phase).catch((err) => console.error("[breathing] cue failed:", err))
      }
      vibrate(def.phase)
    }

    intervalRef.current = setInterval(() => {
      if (unmountedRef.current) { clearBreathing(); return }
      const seconds = Math.max(0, def.seconds - Math.floor((Date.now() - phaseStart) / 1000))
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
            setHasCompleted(true)
            setIsPaused(false)
            if (soundEnabledRef.current) {
              playAlarm("gong").catch((err) => console.error("[breathing] Audio playback failed:", err))
            }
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
    setHasCompleted(false)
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
    setHasCompleted(false)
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

  const isIdle = phase === "idle"
  const phaseIndex = PHASES.findIndex(p => p.phase === phase)
  const elapsed = hasCompleted ? totalCycles * CYCLE_SECONDS : isIdle ? 0
    : (cycle - 1) * CYCLE_SECONDS
      + PHASES.slice(0, phaseIndex).reduce((sum, p) => sum + p.seconds, 0)
      + (currentPhaseDef!.seconds - secondsLeft)
  const progress = elapsed / (totalCycles * CYCLE_SECONDS)
  const duration = totalCycles * CYCLE_SECONDS
  const phaseLabel = hasCompleted ? "Nicely done" : isPaused ? "Paused" : isIdle ? "Ready when you are" : currentPhaseDef?.label

  return (
    <div className="flex w-full flex-col gap-4">
      <div className="relative mx-auto flex size-40 items-center justify-center sm:size-52">
        <div aria-hidden="true" className="absolute inset-4 rounded-full bg-[#81b99d]/10 blur-2xl" />
        <svg aria-hidden="true" className="absolute inset-0 size-full -rotate-90" viewBox="0 0 200 200">
          <circle cx="100" cy="100" r="96" fill="none" stroke="#a5d5c1" strokeOpacity="0.1" strokeWidth="1" />
          <circle cx="100" cy="100" r="96" fill="none" stroke="#a5d5c1" strokeWidth="1.5" pathLength="100" strokeDasharray="100" strokeDashoffset={100 - progress * 100} className="transition-[stroke-dashoffset] duration-700 ease-linear motion-reduce:transition-none" />
        </svg>
        {/* The cat breathes with the exercise, inside the progress ring. */}
        <BreathingCat
          breath={breath}
          phase={isPaused ? "idle" : phase}
          className="relative size-full p-3 text-[#edf5f0]"
        />
      </div>
      <div className="flex flex-col items-center gap-1 text-center">
        <p role="status" aria-live="polite" className="text-[13px] font-medium text-[#c0d8ca]">{phaseLabel}</p>
        {hasCompleted ? (
          <Check className="my-1 size-12 text-[#b8dfca]" aria-hidden="true" />
        ) : (
          <span aria-hidden="true" className={cn("font-light tabular-nums tracking-[-0.06em] text-[#edf5f0]", isIdle ? "text-3xl" : "text-4xl")}>
            {isIdle ? "4·7·8" : secondsLeft}
          </span>
        )}
        <span className="text-[10px] tracking-wide text-[#8fae9e]">
          {hasCompleted ? "A moment, just for you." : isIdle ? "find your rhythm" : isPaused ? "take your time" : "seconds"}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2" aria-label="Breathing sequence">
        {PHASES.map(p => {
          const active = phase === p.phase
          return (
            <div key={p.phase} aria-current={active ? "step" : undefined} className={cn(
              "flex items-center justify-center gap-2 rounded-xl border px-2 py-3 text-xs transition-colors",
              active ? "border-[#a5d5c1]/25 bg-[#a5d5c1]/10 text-[#d4ecdf]" : "border-white/5 bg-white/[0.02] text-[#8a9f93]"
            )}>
              <span>{p.shortLabel}</span>
              <span className={cn("tabular-nums", active ? "text-[#b3d9c4]" : "text-[#647e6f]")}>{p.seconds}s</span>
            </div>
          )
        })}
      </div>

      <div className="flex items-center justify-between px-1">
        <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-[#91a99b]">
          {hasCompleted ? `${totalCycles} rounds complete` : isIdle ? `${totalCycles} gentle rounds` : `Round ${cycle} of ${totalCycles}`}
        </p>
        <div className="flex gap-1.5" aria-hidden="true">
          {Array.from({ length: totalCycles }, (_, i) => (
            <span key={i} className={cn("h-1.5 w-4 rounded-full transition-colors", hasCompleted || (!isIdle && i < cycle - 1) ? "bg-[#a5d5c1]" : !isIdle && i === cycle - 1 ? "bg-[#a5d5c1]/50" : "bg-white/10")} />
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button
          onClick={isIdle ? start : isPaused ? resume : pause}
          className="h-12 flex-1 gap-2 rounded-2xl bg-[#b8dcca] text-sm font-medium text-[#183c2c] shadow-none hover:bg-[#cee9db] focus-visible:ring-[#b8dcca]"
        >
          {!isIdle && !isPaused ? <Pause className="size-4" aria-hidden="true" /> : <Play className="size-4" aria-hidden="true" />}
          {hasCompleted ? "Breathe again" : isIdle ? "Begin breathing" : isPaused ? "Resume" : "Pause"}
        </Button>
        {(!isIdle || hasCompleted) && (
          <Button variant="ghost" size="icon" className="size-12 rounded-2xl border border-white/10 text-[#aac5b6] hover:bg-white/5 hover:text-[#edf5f0]" onClick={reset} aria-label="Reset breathing">
            <RotateCcw className="size-4" aria-hidden="true" />
          </Button>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 px-1 text-[11px] text-[#7d9888]">
        <button type="button" onClick={() => setSoundEnabled(v => !v)} aria-label="Sound cues" aria-pressed={soundEnabled} className="flex min-h-7 items-center gap-1.5 rounded-md hover:text-[#c0d8ca] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#b8dcca]">
          {soundEnabled ? <Volume2 className="size-3.5" aria-hidden="true" /> : <VolumeX className="size-3.5" aria-hidden="true" />}
          Sound cues {soundEnabled ? "on" : "off"}
        </button>
        <span>{Math.floor(duration / 60)}m {String(duration % 60).padStart(2, "0")}s · {totalCycles} rounds</span>
      </div>
    </div>
  )
}
