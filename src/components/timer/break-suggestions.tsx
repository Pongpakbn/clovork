"use client"

import { useState, useEffect, useCallback } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { RefreshCw, Check } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

type BreakType = "short_break" | "long_break"

interface BreakSuggestion {
  emoji: string
  label: string
  description: string
  category: "movement" | "hydration" | "mindfulness" | "snack"
}

const SHORT_BREAK_SUGGESTIONS: BreakSuggestion[] = [
  { emoji: "🚶", label: "Take a short walk", description: "Get your blood flowing with a quick stroll around the room", category: "movement" },
  { emoji: "🧘", label: "Stretch for 30 seconds", description: "Roll your shoulders and stretch your neck", category: "movement" },
  { emoji: "👀", label: "20-20-20 rule", description: "Look at something 20ft away for 20 seconds", category: "mindfulness" },
  { emoji: "💧", label: "Drink a glass of water", description: "Hydration helps maintain focus and energy", category: "hydration" },
  { emoji: "🧠", label: "Take 5 deep breaths", description: "Breathe in for 4 counts, out for 6", category: "mindfulness" },
  { emoji: "📱", label: "Check in with yourself", description: "How are you feeling? Rate your energy level", category: "mindfulness" },
  { emoji: "🧹", label: "Tidy your desk", description: "A clean workspace boosts productivity", category: "movement" },
]

const LONG_BREAK_SUGGESTIONS: BreakSuggestion[] = [
  { emoji: "🚶", label: "Go for a 10-min walk outside", description: "Fresh air and sunlight reset your focus", category: "movement" },
  { emoji: "🧘", label: "Do a full body stretch", description: "5 minutes of stretching relieves tension", category: "movement" },
  { emoji: "🍎", label: "Eat a healthy snack", description: "Refuel with nuts, fruit, or yogurt", category: "snack" },
  { emoji: "💧", label: "Refill your water bottle", description: "Stay hydrated throughout the day", category: "hydration" },
  { emoji: "☕", label: "Make tea or coffee", description: "A warm drink is a mindful ritual", category: "snack" },
  { emoji: "🌱", label: "Step outside for fresh air", description: "Even 2 minutes outside resets your brain", category: "mindfulness" },
  { emoji: "📖", label: "Read something non-work", description: "Give your brain a different kind of stimulus", category: "mindfulness" },
  { emoji: "🎵", label: "Listen to one song", description: "Pick a favorite and really listen to it", category: "mindfulness" },
]

const categoryColors: Record<string, string> = {
  movement: "bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20",
  hydration: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
  mindfulness: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20",
  snack: "bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20",
}

const categoryLabels: Record<string, string> = {
  movement: "Movement",
  hydration: "Hydration",
  mindfulness: "Mindfulness",
  snack: "Nutrition",
}

interface BreakSuggestionsProps {
  mode: BreakType
  onDismiss?: () => void
}

export function BreakSuggestions({ mode, onDismiss }: BreakSuggestionsProps) {
  const [suggestion, setSuggestion] = useState<BreakSuggestion | null>(null)
  const [done, setDone] = useState(false)

  const pickNew = useCallback(() => {
    const list = mode === "long_break" ? LONG_BREAK_SUGGESTIONS : SHORT_BREAK_SUGGESTIONS
    const next = list[Math.floor(Math.random() * list.length)]
    setSuggestion(next)
    setDone(false)
  }, [mode])

  useEffect(() => {
    pickNew()
  }, [pickNew])

  if (!suggestion) return null

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={suggestion.label}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: 0.25 }}
        className="flex flex-col items-center gap-2 max-w-60 mx-auto"
      >
        <p className="text-[10px] text-muted-foreground/60">
          {mode === "long_break" ? "break idea" : "quick break idea"}
        </p>

        <div
          className={cn(
            "w-full rounded-xl px-3 py-2.5 border backdrop-blur-2xl bg-background/60 border-border transition-all shadow-2xl",
            done && "bg-green-500/10 border-green-500/20"
          )}
        >
          <div className="flex items-center gap-3">
            <span className="text-xl" role="img" aria-hidden="true">
              {done ? "✅" : suggestion.emoji}
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium leading-tight">{done ? "Nice work!" : suggestion.label}</p>
              {!done && (
                <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug">
                  {suggestion.description}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1">
          {!done ? (
            <>
              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9"
                onClick={() => setDone(true)}
                aria-label="Mark as done"
              >
                <Check className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9"
                onClick={pickNew}
                aria-label="Next suggestion"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </Button>
            </>
          ) : (
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9"
              onClick={pickNew}
              aria-label="Next suggestion"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  )
}
