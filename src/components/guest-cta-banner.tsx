"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { X, UserPlus } from "lucide-react"
import { isGuestCtaDismissed, dismissGuestCta, getGuestCompletedCount } from "@/lib/guest-storage"

function getInitialDismissed(): boolean {
  if (typeof window === "undefined") return true
  return isGuestCtaDismissed()
}

function getInitialCount(): number {
  if (typeof window === "undefined") return 0
  return getGuestCompletedCount()
}

export function GuestCtaBanner() {
  const [dismissed, setDismissed] = useState(getInitialDismissed)
  const [completedCount, setCompletedCount] = useState(getInitialCount)

  useEffect(() => {
    const interval = setInterval(() => {
      setCompletedCount(getGuestCompletedCount())
    }, 5000)
    return () => clearInterval(interval)
  }, [])

  if (dismissed) return null

  const isProminent = completedCount >= 3

  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-full max-w-md px-4">
      <div className={`rounded-2xl border backdrop-blur-xl px-5 py-4 flex items-center gap-4 ${
        isProminent
          ? "bg-primary/10 border-primary/30"
          : "bg-muted/80 border-border/50"
      }`}>
        <div className={`rounded-xl p-2 ${isProminent ? "bg-primary/20" : "bg-muted"}`}>
          <UserPlus className={`h-4 w-4 ${isProminent ? "text-primary" : "text-muted-foreground"}`} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium">
            {isProminent
              ? `${completedCount} sessions completed! Save your progress`
              : "Sessions saved locally"}
          </p>
          <p className="text-xs text-muted-foreground">
            Sign up to sync across devices & unlock achievements
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" className="text-xs h-8 rounded-full" asChild>
            <Link href="/register">Sign Up</Link>
          </Button>
          <button
            onClick={() => { setDismissed(true); dismissGuestCta() }}
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  )
}
