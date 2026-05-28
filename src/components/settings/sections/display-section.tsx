"use client"

import { Button } from "@/components/ui/button"
import { FlipHorizontal } from "lucide-react"
import { useSessionState } from "@/hooks/use-session-state"

export function DisplaySection() {
  const { displayStyle, toggleDisplayStyle } = useSessionState()

  return (
    <div className="space-y-6 pb-8">
      <h3 className="text-[11px] font-semibold text-muted-foreground/50 uppercase tracking-widest">Display Style</h3>
      <div className="flex gap-3">
        <Button
          variant={displayStyle === "circle" ? "default" : "outline"}
          className="flex-1 gap-2"
          onClick={toggleDisplayStyle}
        >
          <div className="h-3 w-3 rounded-full border-2 border-current" />
          Circle
        </Button>
        <Button
          variant={displayStyle === "flip" ? "default" : "outline"}
          className="flex-1 gap-2"
          onClick={toggleDisplayStyle}
        >
          <FlipHorizontal className="h-4 w-4" />
          Flip
        </Button>
      </div>
    </div>
  )
}
