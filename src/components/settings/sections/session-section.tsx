"use client"

import { DailyPlan } from "@/components/timer/daily-plan"
import { StreakDisplay } from "@/components/timer/streak-display"
import { DailyGoal } from "@/components/timer/daily-goal"
import { DailyQuote } from "@/components/timer/daily-quote"
import { Flame, Target, Quote } from "lucide-react"

export function SessionSection() {
  return (
    <div className="space-y-6 pb-8">
      <DailyPlan />

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl p-4 bg-muted/40 border border-border/50">
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-muted-foreground/60 mb-2">
            <Flame className="h-3 w-3" /> Streak
          </div>
          <StreakDisplay />
        </div>
        <div className="rounded-xl p-4 bg-muted/40 border border-border/50">
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-muted-foreground/60 mb-2">
            <Target className="h-3 w-3" /> Daily Goal
          </div>
          <DailyGoal />
        </div>
      </div>

      <div className="rounded-xl p-5 bg-primary/3 border border-primary/10 text-center italic">
        <Quote className="h-4 w-4 text-primary/20 mx-auto mb-3" />
        <DailyQuote />
      </div>
    </div>
  )
}
