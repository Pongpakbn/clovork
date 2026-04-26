"use client"

import { useState, useEffect } from "react"

type BreakType = "short_break" | "long_break"

interface BreakSuggestion {
  emoji: string
  label: string
  category: "movement" | "hydration" | "mindfulness" | "snack"
}

const SHORT_BREAK_SUGGESTIONS: BreakSuggestion[] = [
  { emoji: "🚶", label: "Take a short walk", category: "movement" },
  { emoji: "🧘", label: "Stretch for 30 seconds", category: "movement" },
  { emoji: "👀", label: "Look at something 20ft away", category: "mindfulness" },
  { emoji: "💧", label: "Drink a glass of water", category: "hydration" },
  { emoji: "🪴", label: "Water your plant", category: "hydration" },
  { emoji: "🧠", label: "Take 5 deep breaths", category: "mindfulness" },
  { emoji: "📱", label: "Check in with yourself", category: "mindfulness" },
  { emoji: "🧹", label: "Tidy your desk", category: "movement" },
]

const LONG_BREAK_SUGGESTIONS: BreakSuggestion[] = [
  { emoji: "🚶", label: "Go for a 10-min walk outside", category: "movement" },
  { emoji: "🧘", label: "Do a full body stretch", category: "movement" },
  { emoji: "🍎", label: "Eat a healthy snack", category: "snack" },
  { emoji: "💧", label: "Refill your water bottle", category: "hydration" },
  { emoji: "☕", label: "Make tea or coffee", category: "snack" },
  { emoji: "🌱", label: "Step outside for fresh air", category: "mindfulness" },
  { emoji: "📖", label: "Read something non-work", category: "mindfulness" },
  { emoji: "🎵", label: "Listen to one song", category: "mindfulness" },
]

function getSuggestion(type: BreakType): BreakSuggestion {
  const list = type === "long_break" ? LONG_BREAK_SUGGESTIONS : SHORT_BREAK_SUGGESTIONS
  return list[Math.floor(Math.random() * list.length)]
}

interface BreakSuggestionsProps {
  mode: BreakType
  onDismiss?: () => void
}

export function BreakSuggestions({ mode, onDismiss }: BreakSuggestionsProps) {
  const [suggestion, setSuggestion] = useState<BreakSuggestion | null>(null)

  useEffect(() => {
    setSuggestion(getSuggestion(mode))
  }, [mode])

  if (!suggestion) return null

  const categoryLabel: Record<BreakSuggestion["category"], string> = {
    movement: "Movement",
    hydration: "Hydration",
    mindfulness: "Mindfulness",
    snack: "Nutrition",
  }

  return (
    <div className="flex flex-col items-center gap-3 p-4">
      <p className="text-sm font-medium text-muted-foreground">
        {mode === "long_break" ? "Long break idea" : "Quick break idea"}
      </p>
      <div className="flex items-center gap-3 bg-muted/50 rounded-xl px-5 py-3">
        <span className="text-3xl" role="img" aria-hidden="true">{suggestion.emoji}</span>
        <div>
          <p className="text-sm font-medium">{suggestion.label}</p>
          <p className="text-xs text-muted-foreground">{categoryLabel[suggestion.category]}</p>
        </div>
      </div>
      <button
        onClick={() => setSuggestion(getSuggestion(mode))}
        className="text-xs text-muted-foreground hover:text-foreground transition-colors"
      >
        Show me another →
      </button>
    </div>
  )
}
