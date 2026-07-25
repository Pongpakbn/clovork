"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Timer, Trophy, ArrowRight, Check, Bell } from "lucide-react"
import { cn } from "@/lib/utils"
import { toast } from "sonner"
import { useQueryClient } from "@tanstack/react-query"
import { db, qk } from "@/lib/store"

const ONBOARDED_KEY = "clovork_onboarded"

export function isOnboarded(): boolean {
  if (typeof window === "undefined") return true
  return localStorage.getItem(ONBOARDED_KEY) === "true"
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
    icon: Trophy,
    title: "Achievements",
    description: "Unlock badges for streaks, milestones, and consistency. Track your progress with detailed statistics.",
    color: "text-yellow-500",
    bg: "bg-yellow-500/10",
  },
  {
    icon: Bell,
    title: "Stay on Track",
    description: "Get notified when your timer ends, even when Clovork is in the background.",
    color: "text-blue-500",
    bg: "bg-blue-500/10",
  },
]

const PRESETS = [
  { label: "25/5 Classic", desc: "25 min work, 5 min break", work: 25, short: 5 },
  { label: "50/10 Deep", desc: "50 min work, 10 min break", work: 50, short: 10 },
  { label: "Skip for now", desc: "Use default settings", work: null, short: null },
]

export function Onboarding({ onComplete }: { onComplete: () => void }) {
  const [step, setStep] = useState(0)
  const [selectedPreset, setSelectedPreset] = useState<number | null>(null)
  const [nickname, setNickname] = useState("")

  const qc = useQueryClient()

  const submitNickname = () => {
    const name = nickname.trim()
    if (!name) return
    db.setUserName(name)
    qc.invalidateQueries({ queryKey: ["userName"] as const })
    setStep((s) => s + 1)
  }

  // Step 0 = nickname, Steps 1-3 = feature tour, Step 4 = preset, Step 5 = done
  const isNicknameStep = step === 0
  const isPresetStep = step === steps.length + 1
  const isFinished = step > steps.length + 1

  if (isFinished) return null

  const handleFinish = () => {
    localStorage.setItem(ONBOARDED_KEY, "true")
    onComplete()
  }

  // Preset selection step (after feature tour)
  if (isPresetStep) {
    return (
      <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
        <div className="max-w-sm w-full rounded-2xl border bg-card p-8 shadow-2xl space-y-6 text-center">
          <div>
            <h2 className="text-2xl font-bold">Choose your rhythm</h2>
            <p className="text-muted-foreground mt-2">Pick a timer preset or customize later in Settings</p>
          </div>

          <div className="space-y-3">
            {PRESETS.map((p, i) => (
              <button
                key={p.label}
                onClick={() => setSelectedPreset(i)}
                className={cn(
                  "w-full text-left p-4 rounded-xl border-2 transition-all",
                  selectedPreset === i
                    ? "border-primary bg-primary/5"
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
                db.updateSettings({ workDuration: preset.work, shortBreakDuration: preset.short })
                qc.invalidateQueries({ queryKey: qk.settings })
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

  // Nickname step (first step)
  if (isNicknameStep) {
    return (
      <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
        <div className="max-w-sm w-full rounded-2xl border bg-card p-8 shadow-2xl space-y-6 text-center">
          <div>
            <h2 className="text-2xl font-bold">Welcome to Clovork</h2>
            <p className="text-muted-foreground mt-2">What should we call you?</p>
          </div>

          <input
            type="text"
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") submitNickname()
            }}
            placeholder="Your nickname"
            maxLength={50}
            autoFocus
            className="w-full rounded-xl border-2 border-border bg-transparent px-4 py-3 text-center text-lg outline-none transition-colors focus:border-primary placeholder:text-muted-foreground/50"
          />

          <div className="flex items-center justify-between">
            <button
              onClick={() => setStep(s => s + 1)}
              className="text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              Skip
            </button>
            <Button
              size="lg"
              className="rounded-full px-8"
              disabled={!nickname.trim()}
              onClick={submitNickname}
            >
              Continue <ArrowRight className="h-4 w-4 ml-1" />
            </Button>
          </div>
        </div>
      </div>
    )
  }

  // Feature tour steps (steps 1-3)
  const current = steps[step - 1]

  return (
    <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="max-w-sm w-full rounded-2xl border bg-card p-8 shadow-2xl space-y-6 text-center">
        {/* Progress dots */}
        <div className="flex justify-center gap-2">
          {steps.map((_, i) => (
            <div
              key={i}
              className={cn(
                "h-2 rounded-full transition-all",
                i === step - 1 ? "w-8 bg-primary" : i < step - 1 ? "w-2 bg-primary/50" : "w-2 bg-muted"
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
          <h2 className="text-2xl font-bold">{current.title}</h2>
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
          {step === 3 ? (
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
                    toast.success("Notifications already enabled")
                  } else if (Notification.permission === "denied") {
                    toast.error("Notifications blocked — enable them in your browser settings")
                  } else {
                    const result = await Notification.requestPermission()
                    if (result === "granted") {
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
              {step < steps.length ? (
                <>Next <ArrowRight className="h-4 w-4 ml-1" /></>
              ) : (
                <>Continue <Check className="h-4 w-4 ml-1" /></>
              )}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
