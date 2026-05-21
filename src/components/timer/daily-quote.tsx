"use client"

import { useSyncExternalStore } from "react"
import { Sparkles } from "lucide-react"
import { useState } from "react"

const QUOTES = [
  { text: "The secret of getting ahead is getting started.", author: "Mark Twain" },
  { text: "It is not enough to be busy. The question is: what are we busy about?", author: "Henry David Thoreau" },
  { text: "Focus on being productive instead of busy.", author: "Tim Ferriss" },
  { text: "The way to get started is to quit talking and begin doing.", author: "Walt Disney" },
  { text: "Don't watch the clock; do what it does. Keep going.", author: "Sam Levenson" },
  { text: "Action is the foundational key to all success.", author: "Pablo Picasso" },
  { text: "You don't have to be great to start, but you have to start to be great.", author: "Zig Ziglar" },
  { text: "The only way to do great work is to love what you do.", author: "Steve Jobs" },
  { text: "Start where you are. Use what you have. Do what you can.", author: "Arthur Ashe" },
  { text: "Success is the sum of small efforts, repeated day in and day out.", author: "Robert Collier" },
  { text: "Your future is created by what you do today, not tomorrow.", author: "Robert Kiyosaki" },
  { text: "The best time to plant a tree was 20 years ago. The second best time is now.", author: "Chinese Proverb" },
  { text: "Productivity is never an accident. It is always the result of intelligent effort.", author: "Paul J. Meyer" },
  { text: "Do the hard jobs first. The easy jobs will take care of themselves.", author: "Dale Carnegie" },
  { text: "Amateurs sit and wait for inspiration. The rest of us just get up and go to work.", author: "Stephen King" },
  { text: "A year from now you may wish you had started today.", author: "Karen Lamb" },
  { text: "Small daily improvements over time lead to stunning results.", author: "Robin Sharma" },
  { text: "What we fear doing most is usually what we most need to do.", author: "Tim Ferriss" },
  { text: "The effective executive focuses on contribution.", author: "Peter Drucker" },
  { text: "Where focus goes, energy flows.", author: "Tony Robbins" },
  { text: "One thing at a time. Most important thing first.", author: "Gary Keller" },
  { text: "Until we can manage time, we can manage nothing else.", author: "Peter Drucker" },
  { text: "Time is what we want most, but what we use worst.", author: "William Penn" },
  { text: "Lost time is never found again.", author: "Benjamin Franklin" },
  { text: "The bad news is time flies. The good news is you're the pilot.", author: "Michael Altshuler" },
  { text: "It's not that I'm so smart, it's just that I stay with problems longer.", author: "Albert Einstein" },
  { text: "Discipline is choosing between what you want now and what you want most.", author: "Abraham Lincoln" },
  { text: "Every moment is a fresh beginning.", author: "T.S. Eliot" },
]

function getDailyQuote() {
  const today = new Date()
  const dayOfYear = Math.floor(
    (today.getTime() - new Date(today.getFullYear(), 0, 0).getTime()) / 86400000
  )
  return QUOTES[dayOfYear % QUOTES.length]
}

const subscribe = () => () => {}
const getSnapshot = () => true
const getServerSnapshot = () => false

export function DailyQuote() {
  const mounted = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
  const [dismissed, setDismissed] = useState(false)

  if (!mounted || dismissed) return null

  const quote = getDailyQuote()
  const stored = localStorage.getItem("poromodo-quote-dismissed")
  const today = new Date().toISOString().split("T")[0]
  if (stored === today) return null

  return (
    <div className="w-full max-w-md mx-auto">
      <div className="bg-gradient-to-r from-primary/5 via-primary/10 to-primary/5 rounded-xl p-4 text-center relative">
        <Sparkles className="h-4 w-4 text-primary/60 mx-auto mb-2" />
        <p className="text-sm italic text-foreground/80 leading-relaxed">
          &ldquo;{quote.text}&rdquo;
        </p>
        <p className="text-xs text-muted-foreground mt-1.5">&mdash; {quote.author}</p>
        <button
          onClick={() => {
            localStorage.setItem("poromodo-quote-dismissed", new Date().toISOString().split("T")[0])
            setDismissed(true)
          }}
          className="absolute top-2 right-2 text-muted-foreground/50 hover:text-muted-foreground text-xs"
        >
          &times;
        </button>
      </div>
    </div>
  )
}
