"use client"

import { useState } from "react"
import { Check, ChevronDown } from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import type { TimerMode } from "@/lib/timer-persistence"

const MODES: { key: TimerMode; label: string }[] = [
  { key: "work", label: "Focus Time" },
  { key: "short_break", label: "Short Break" },
  { key: "long_break", label: "Long Break" },
]

interface TimerModePickerProps {
  mode: TimerMode
  onModeChange: (mode: TimerMode) => void
  className: string
}

/** Names the current mode above the digits and lets you pick another, on the timer page and in Focus Mode alike. */
export function TimerModePicker({ mode, onModeChange, className }: TimerModePickerProps) {
  const [open, setOpen] = useState(false)

  const choose = (nextMode: TimerMode) => {
    setOpen(false)
    // Picking the current mode must not restart the run in progress.
    if (nextMode !== mode) onModeChange(nextMode)
  }

  return (
    // The digits around this are a drag surface (double-click resets it). React
    // bubbles events from the popover through here too, despite its portal.
    <div onPointerDown={e => e.stopPropagation()} onDoubleClick={e => e.stopPropagation()}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          title="Change mode"
          className={cn(
            "relative -my-2 cursor-pointer rounded-full px-5 py-2 text-xs font-semibold uppercase tracking-[0.25em] transition-colors hover:bg-foreground/10",
            className
          )}
        >
          {MODES.find(m => m.key === mode)?.label}
          {/* Out of the flow, so the name stays centred over the digits */}
          <ChevronDown className="absolute right-1.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 opacity-60" aria-hidden="true" />
        </PopoverTrigger>
        <PopoverContent aria-label="Timer mode" className="w-44 rounded-xl p-1.5">
          {MODES.map(m => (
            <button
              key={m.key}
              type="button"
              aria-pressed={m.key === mode}
              onClick={() => choose(m.key)}
              className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm transition-colors hover:bg-foreground/10"
            >
              {m.label}
              {m.key === mode && <Check className="h-4 w-4" aria-hidden="true" />}
            </button>
          ))}
        </PopoverContent>
      </Popover>
    </div>
  )
}
