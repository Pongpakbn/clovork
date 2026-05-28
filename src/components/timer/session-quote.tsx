"use client"

import { useState, useEffect, useRef } from "react"
import { Sparkles } from "lucide-react"

const WORK_QUOTES = [
  { text: "The secret of getting ahead is getting started.", author: "Mark Twain" },
  { text: "Focus on being productive instead of busy.", author: "Tim Ferriss" },
  { text: "The way to get started is to quit talking and begin doing.", author: "Walt Disney" },
  { text: "Don't watch the clock; do what it does. Keep going.", author: "Sam Levenson" },
  { text: "Action is the foundational key to all success.", author: "Pablo Picasso" },
  { text: "You don't have to be great to start, but you have to start to be great.", author: "Zig Ziglar" },
  { text: "The only way to do great work is to love what you do.", author: "Steve Jobs" },
  { text: "Do the hard jobs first. The easy jobs will take care of themselves.", author: "Dale Carnegie" },
  { text: "Where focus goes, energy flows.", author: "Tony Robbins" },
  { text: "One thing at a time. Most important thing first.", author: "Gary Keller" },
  { text: "Discipline is choosing between what you want now and what you want most.", author: "Abraham Lincoln" },
  { text: "Amateurs sit and wait for inspiration. The rest of us just get up and go to work.", author: "Stephen King" },
]

const BREAK_QUOTES = [
  { text: "Almost everything will work again if you unplug it for a few minutes.", author: "Anne Lamott" },
  { text: "Rest is not idleness, and to lie sometimes on the grass is by no means a waste of time.", author: "John Lubbock" },
  { text: "Take rest; a field that has rested gives a bountiful crop.", author: "Ovid" },
  { text: "Every moment is a fresh beginning.", author: "T.S. Eliot" },
  { text: "Small daily improvements over time lead to stunning results.", author: "Robin Sharma" },
  { text: "Your future is created by what you do today, not tomorrow.", author: "Robert Kiyosaki" },
  { text: "Success is the sum of small efforts, repeated day in and day out.", author: "Robert Collier" },
  { text: "The best time to plant a tree was 20 years ago. The second best time is now.", author: "Chinese Proverb" },
]

const HISTORY_KEY = "poromodo-quote-history"
const MAX_HISTORY = 8

function getQuoteHistory(): string[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

function addToHistory(text: string) {
  const history = getQuoteHistory()
  history.push(text)
  if (history.length > MAX_HISTORY) history.shift()
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify(history)) } catch {}
}

interface SessionQuoteProps {
  mode: "work" | "short_break" | "long_break"
  isRunning: boolean
}

export function SessionQuote({ mode, isRunning }: SessionQuoteProps) {
  const pool = mode === "work" ? WORK_QUOTES : BREAK_QUOTES
  const [quoteIndex, setQuoteIndex] = useState(() => Math.floor(Math.random() * pool.length))
  const [visible, setVisible] = useState(false)
  const [prevMode, setPrevMode] = useState(mode)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastHistoryRef = useRef("")

  if (prevMode !== mode && isRunning) {
    setPrevMode(mode)
    setQuoteIndex(i => i + 1)
    setVisible(true)
  }

  const quote = pool[quoteIndex % pool.length]

  useEffect(() => {
    if (visible && quote && lastHistoryRef.current !== quote.text) {
      lastHistoryRef.current = quote.text
      addToHistory(quote.text)
    }
  }, [visible, quote])

  useEffect(() => {
    if (!visible) return
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => setVisible(false), 8000)
    return () => { if (timerRef.current) clearTimeout(timerRef.current) }
  }, [visible])

  if (!visible || !quote) return null

  return (
    <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 pointer-events-none animate-in fade-in duration-700">
      <div className="bg-background/80 backdrop-blur-xl rounded-2xl px-8 py-6 max-w-md text-center shadow-2xl border border-border/50">
        <Sparkles className="h-4 w-4 text-primary/60 mx-auto mb-3" />
        <p className="text-sm italic text-foreground/90 leading-relaxed">
          &ldquo;{quote.text}&rdquo;
        </p>
        <p className="text-xs text-muted-foreground mt-2">&mdash; {quote.author}</p>
      </div>
    </div>
  )
}
