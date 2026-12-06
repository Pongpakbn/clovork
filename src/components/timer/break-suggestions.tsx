"use client"

import { memo, useState, useCallback } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { RefreshCw, Check, X } from "lucide-react"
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
}

// Memoized: `mode` is the only prop, stable across the timer's per-second
// re-renders during the wind-down.
export const BreakSuggestions = memo(function BreakSuggestions({ mode }: BreakSuggestionsProps) {
  const list = mode === "long_break" ? LONG_BREAK_SUGGESTIONS : SHORT_BREAK_SUGGESTIONS
  const [index, setIndex] = useState(() => Math.floor(Math.random() * list.length))
  const [visible, setVisible] = useState(true)

  const [prevMode, setPrevMode] = useState(mode)
  if (mode !== prevMode) {
    setPrevMode(mode)
    setIndex(i => i + 1)
    setVisible(true)
  }

  const suggestion = list[index % list.length]

  const pickNew = useCallback(() => {
    setIndex(i => i + 1)
    setVisible(true)
  }, [])

  const handleDismiss = useCallback(() => {
    setVisible(false)
  }, [])

  return (
    <AnimatePresence mode="wait">
      {visible && (
        <motion.div
          key={suggestion.label}
          initial={{ opacity: 0, y: 10, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -10, scale: 0.95 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="w-72"
        >
          <div className="rounded-2xl border backdrop-blur-2xl bg-background/35 border-white/10 shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between px-4 pt-3 pb-1">
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground/60 font-medium uppercase tracking-wider">
                  {mode === "long_break" ? "Break Idea" : "Quick Break"}
                </span>
                <span className={cn(
                  "text-[10px] font-medium px-1.5 py-0.5 rounded-full border",
                  categoryColors[suggestion.category]
                )}>
                  {categoryLabels[suggestion.category]}
                </span>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6 text-muted-foreground/40 hover:text-foreground"
                onClick={handleDismiss}
                aria-label="Dismiss"
              >
                <X className="h-3 w-3" />
              </Button>
            </div>

            {/* Content */}
            <div className="px-4 py-3">
              <div className="flex items-start gap-3">
                <span className="text-2xl mt-0.5" role="img" aria-hidden="true">
                  {suggestion.emoji}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium leading-snug">{suggestion.label}</p>
                  <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                    {suggestion.description}
                  </p>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center border-t border-white/10 px-2 py-1.5">
              <Button
                variant="ghost"
                size="sm"
                className="h-8 text-xs gap-1.5 text-muted-foreground hover:text-green-600 hover:bg-green-500/10"
                onClick={handleDismiss}
              >
                <Check className="h-3.5 w-3.5" />
                Done
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 text-xs gap-1.5 text-muted-foreground hover:text-foreground ml-auto"
                onClick={pickNew}
              >
                <RefreshCw className="h-3 w-3" />
                Next
              </Button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
})
