"use client"

import { useState } from "react"
import {
  Settings2,
  Wind,
  Volume2,
  VolumeX,
  FlipHorizontal,
  Zap,
  Quote,
  Target,
  Flame,
  Music2
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { SoundMixer } from "./sound-mixer"

import { DailyQuote } from "./daily-quote"
import { DailyGoal } from "./daily-goal"
import { StreakDisplay } from "./streak-display"
import { DailyPlan } from "./daily-plan"

import { ScrollArea } from "@/components/ui/scroll-area"
import { trpc } from "@/lib/trpc"

interface TimerToolsProps {
  muted: boolean
  onToggleMute: () => void
  displayStyle: "circle" | "flip"
  onToggleDisplayStyle: () => void
  onOpenBreathing: () => void
  isGuest: boolean
  onMasterVolumeChange?: (volume: number) => void
}

export function TimerTools({
  muted,
  onToggleMute,
  displayStyle,
  onToggleDisplayStyle,
  onOpenBreathing,
  isGuest,
  onMasterVolumeChange,
}: TimerToolsProps) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button 
          variant="ghost" 
          size="icon" 
          className="h-10 w-10 rounded-xl text-muted-foreground hover:text-foreground hover:bg-accent transition-all"
          title="Settings & Tools"
        >
          <Settings2 className="h-5 w-5" />
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-full sm:w-100 p-0 bg-background/80 backdrop-blur-2xl border-border flex flex-col">
        <SheetHeader className="p-6 border-b border-border text-left shrink-0">
          <SheetTitle className="flex items-center gap-2">
            <Settings2 className="h-5 w-5" />
            Session Settings
          </SheetTitle>
        </SheetHeader>

        <ScrollArea className="flex-1">
          <div className="p-6 space-y-8 pb-20">
            {/* Daily Plan */}
            <DailyPlan />

            {/* Quick Stats Section */}
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-muted/50 rounded-2xl p-4 border border-border">
                <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                  <Flame className="h-3 w-3" /> Streak
                </div>
                <StreakDisplay />
              </div>
              <div className="bg-muted/50 rounded-2xl p-4 border border-border">
                <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                  <Target className="h-3 w-3" /> Daily Goal
                </div>
                <DailyGoal />
              </div>
            </div>

            {/* Display Styles */}
            <section className="space-y-3">
              <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-widest px-1">Display</h3>
              <div className="flex gap-2">
                <Button
                  variant={displayStyle === "circle" ? "default" : "outline"}
                  className="flex-1 gap-2"
                  onClick={onToggleDisplayStyle}
                >
                  <div className="h-3 w-3 rounded-full border-2 border-current" />
                  Circle
                </Button>
                <Button
                  variant={displayStyle === "flip" ? "default" : "outline"}
                  className="flex-1 gap-2"
                  onClick={onToggleDisplayStyle}
                >
                  <FlipHorizontal className="h-4 w-4" />
                  Flip
                </Button>
              </div>
            </section>

            {/* Tools */}
            <section className="space-y-3">
              <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-widest px-1">Focus Tools</h3>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" className="gap-2" onClick={onOpenBreathing}>
                  <Wind className="h-4 w-4" /> Breathing
                </Button>
                <Button variant="outline" className="gap-2" onClick={onToggleMute}>
                  {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                  {muted ? "Unmute" : "Mute"}
                </Button>
              </div>
            </section>

            {/* Sound Mixer */}
            <section className="space-y-3">
              <div className="flex items-center gap-2 px-1">
                <Music2 className="h-4 w-4 text-muted-foreground" />
                <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-widest">Atmosphere</h3>
              </div>
              <SoundMixer muted={muted} isGuest={isGuest} onMasterVolumeChange={onMasterVolumeChange} />
            </section>


            {/* Quote */}
            <div className="bg-primary/5 rounded-2xl p-6 border border-primary/10 italic text-center">
              <Quote className="h-5 w-5 text-primary/20 mx-auto mb-3" />
              <DailyQuote />
            </div>
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  )
}
