"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Timer, Music, ArrowRight, Bell } from "lucide-react"
import { cn } from "@/lib/utils"
import { toast } from "sonner"
import { useQueryClient } from "@tanstack/react-query"
import { db, qk } from "@/lib/store"
import { KEYS } from "@/lib/store/storage"
import { useModalA11y } from "@/hooks/use-modal-a11y"

export function isOnboarded(): boolean {
  if (typeof window === "undefined") return true
  try {
    return localStorage.getItem(KEYS.onboarded) === "true"
  } catch {
    // Storage blocked: touching localStorage throws. Show the tour (it can
    // be skipped) rather than letting the throw reach the root boundary.
    return false
  }
}

const steps = [
  {
    icon: Timer,
    title: "Focus Timer",
    description: "Pomodoro timer with work/break cycles. Choose presets like 25/5 or 50/10, pick a theme, and add ambient sounds to stay in the zone.",
    color: "text-red-500",
    bg: "bg-red-500/10",
  },
  {
    icon: Music,
    title: "Ambiance & Calm",
    description: "Set the mood with rain, café, fireplace, and lofi ambient sounds. Unwind between sessions with guided 4-7-8 breathing exercises.",
    color: "text-emerald-500",
    bg: "bg-emerald-500/10",
  },
  {
    icon: Bell,
    title: "Stay on Track",
    description: "Get notified when your timer ends, even when Clovork is in the background.",
    color: "text-blue-500",
    bg: "bg-blue-500/10",
  },
]

// Same values as the Classic / Deep Work presets in Timer settings — a
// partial preset left long break and cadence at the 25/5 defaults, so the
// settings never showed the preset as active.
const PRESETS = [
  { label: "25/5 Classic", desc: "25 min work, 5 min break, 15 min long break", work: 25, short: 5, long: 15, sessions: 4, secondary: false },
  { label: "50/10 Deep", desc: "50 min work, 10 min break, 20 min long break", work: 50, short: 10, long: 20, sessions: 2, secondary: false },
  { label: "Skip for now", desc: "Start with 25/5 defaults", work: null, short: null, long: null, sessions: null, secondary: true },
]

export function Onboarding({ onComplete }: { onComplete: () => void }) {
  const [step, setStep] = useState(0)
  const [selectedPreset, setSelectedPreset] = useState<number | null>(null)

  const qc = useQueryClient()
  // Focus trap + initial focus + restore-on-close for the modal below (the
  // ref attaches to whichever step's dialog div currently renders).
  const dialogRef = useModalA11y(true)

  // Permission alone doesn't fire anything — the setting must be on too
  // (it defaults to opt-in). Called when permission is (already) granted.
  const enableNotifications = () => {
    try {
      db.updateSettings({ notificationsEnabled: true })
      qc.invalidateQueries({ queryKey: qk.settings })
    } catch {
      // Storage failure shouldn't block finishing onboarding — the user can
      // still enable notifications later from Timer settings.
    }
  }

  // Steps 0-(n-1) = feature tour, Step n = preset, Step n+1 = done
  const isPresetStep = step === steps.length
  const isFinished = step > steps.length

  if (isFinished) return null

  const handleFinish = () => {
    // Best-effort: with storage blocked (private mode, "block all cookies")
    // this throws — swallow it so onComplete always runs, or the user would be
    // trapped behind onboarding on every reload.
    try {
      localStorage.setItem(KEYS.onboarded, "true")
    } catch {}
    onComplete()
  }

  // Preset selection step (after feature tour)
  if (isPresetStep) {
    return (
      <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
        <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="onboarding-title" tabIndex={-1} className="max-w-sm w-full rounded-2xl border border-white/10 bg-card/35 backdrop-blur-2xl p-8 shadow-2xl space-y-6 text-center outline-none">
          <div>
            <h2 id="onboarding-title" className="text-2xl font-bold">Choose your rhythm</h2>
            <p className="text-muted-foreground mt-2">Pick a timer preset or customize later in Settings</p>
          </div>

          <div className="space-y-3">
            {PRESETS.map((p, i) => (
              <button
                key={p.label}
                aria-pressed={selectedPreset === i}
                onClick={() => setSelectedPreset(i)}
                className={cn(
                  "w-full text-left p-4 rounded-xl border-2 transition-all",
                  selectedPreset === i
                    ? "border-primary bg-primary/5"
                    : p.secondary
                      ? "border-dashed border-border/60 hover:border-primary/50"
                      : "border-border hover:border-primary/50"
                )}
              >
                <p className="font-medium">{p.label}</p>
                <p className="text-xs text-muted-foreground">{p.desc}</p>
              </button>
            ))}
          </div>

          <Button
            size="lg"
            className="w-full rounded-full"
            onClick={() => {
              const preset = PRESETS[selectedPreset ?? 2]
              if (preset.work) {
                try {
                  db.updateSettings({
                    workDuration: preset.work,
                    shortBreakDuration: preset.short,
                    longBreakDuration: preset.long,
                    sessionsBeforeLongBreak: preset.sessions,
                  })
                  qc.invalidateQueries({ queryKey: qk.settings })
                } catch {
                  toast.error("Couldn't save the preset", { description: "Browser storage is full or unavailable — the defaults will be used." })
                }
              }
              handleFinish()
            }}
          >
            Let&apos;s go <ArrowRight className="h-4 w-4 ml-1" />
          </Button>
        </div>
      </div>
    )
  }

  // Feature tour steps (0-(n-1))
  const current = steps[step]
  const isLastStep = step === steps.length - 1

  return (
    <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="onboarding-title" tabIndex={-1} className="max-w-sm w-full rounded-2xl border border-white/10 bg-card/35 backdrop-blur-2xl p-8 shadow-2xl space-y-6 text-center outline-none">
        {/* Progress dots */}
        <div className="flex justify-center gap-2">
          {steps.map((_, i) => (
            <div
              key={i}
              className={cn(
                "h-2 rounded-full transition-all",
                i === step ? "w-8 bg-primary" : i < step ? "w-2 bg-primary/50" : "w-2 bg-muted"
              )}
            />
          ))}
        </div>

        {/* Icon */}
        <div className={cn("mx-auto w-20 h-20 rounded-2xl flex items-center justify-center", current.bg)}>
          <current.icon className={cn("h-10 w-10", current.color)} />
        </div>

        {/* Content */}
        <div>
          <h2 id="onboarding-title" className="text-2xl font-bold">{current.title}</h2>
          <p className="text-muted-foreground mt-3 leading-relaxed">{current.description}</p>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between">
          <button
            onClick={handleFinish}
            className="text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            Skip
          </button>
          {isLastStep ? (
            <div className="flex gap-2">
              <Button
                variant="ghost"
                size="sm"
                className="text-muted-foreground"
                onClick={() => setStep(s => s + 1)}
              >
                Maybe Later
              </Button>
              <Button
                size="lg"
                className="rounded-full px-8"
                onClick={async () => {
                  if (!("Notification" in window)) {
                    toast.error("Notifications not supported in this browser")
                  } else if (Notification.permission === "granted") {
                    enableNotifications()
                    toast.success("Notifications already enabled")
                  } else if (Notification.permission === "denied") {
                    toast.error("Notifications blocked — enable them in your browser settings")
                  } else {
                    const result = await Notification.requestPermission()
                    if (result === "granted") {
                      enableNotifications()
                      toast.success("Notifications enabled!")
                    } else {
                      toast("Notifications skipped — you can enable later in Settings")
                    }
                  }
                  setStep(s => s + 1)
                }}
              >
                Enable <Bell className="h-4 w-4 ml-1" />
              </Button>
            </div>
          ) : (
            <Button
              size="lg"
              className="rounded-full px-8"
              onClick={() => setStep(s => s + 1)}
            >
              Next <ArrowRight className="h-4 w-4 ml-1" />
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
