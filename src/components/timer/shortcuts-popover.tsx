"use client"

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Button } from "@/components/ui/button"
import { Keyboard } from "lucide-react"

export const SHORTCUTS = [
  { keys: ["Space"], label: "Start / Pause" },
  { keys: ["R"], label: "Reset" },
  { keys: ["S"], label: "Skip to next session" },
  { keys: ["F"], label: "Fullscreen" },
  { keys: ["M"], label: "Mute / unmute sounds" },
]

/** The "?" of the timer: keyboard shortcuts have no other discoverable home. */
export function ShortcutsPopover() {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="h-9 w-9 sm:h-11 sm:w-11 rounded-xl text-muted-foreground hover:text-foreground hover:bg-accent transition-all"
          aria-label="Keyboard shortcuts"
        >
          <Keyboard className="h-4 w-4 sm:h-5 sm:w-5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-3" align="end" side="bottom">
        <p className="text-[13px] font-medium mb-2">Keyboard shortcuts</p>
        <div className="space-y-1.5">
          {SHORTCUTS.map(s => (
            <div key={s.label} className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">{s.label}</span>
              <span className="flex gap-1">
                {s.keys.map(k => (
                  <kbd
                    key={k}
                    className="px-1.5 py-0.5 text-[11px] font-mono rounded-md border border-border bg-muted/50"
                  >
                    {k}
                  </kbd>
                ))}
              </span>
            </div>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}
