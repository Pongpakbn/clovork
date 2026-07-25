"use client"

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { SoundMixer } from "@/components/timer/sound-mixer"
import { useSessionState } from "@/hooks/use-session-state"
import { Volume2, VolumeX } from "lucide-react"

export function SoundPopover() {
  const { muted, toggleMute } = useSessionState()

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={`h-9 w-9 sm:h-11 sm:w-11 rounded-xl transition-all ${muted ? "text-muted-foreground" : "text-foreground"}`}
          aria-label="Ambient sounds"
        >
          {muted ? <VolumeX className="h-4 w-4 sm:h-5 sm:w-5" /> : <Volume2 className="h-4 w-4 sm:h-5 sm:w-5" />}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-3" align="end" side="top">
        <div className="flex items-center justify-between pb-2 mb-2 border-b">
          <span className="text-[13px] font-medium">Mute all</span>
          <Switch checked={muted} onCheckedChange={toggleMute} />
        </div>
        <SoundMixer muted={muted} />
      </PopoverContent>
    </Popover>
  )
}
