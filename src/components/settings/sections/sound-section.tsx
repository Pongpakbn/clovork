"use client"

import { SoundMixer } from "@/components/timer/sound-mixer"
import { Switch } from "@/components/ui/switch"
import { useSessionState } from "@/hooks/use-session-state"

export function SoundSection() {
  const { muted, toggleMute } = useSessionState()

  return (
    <div className="space-y-6 pb-8">
      <div className="flex items-center justify-between py-1">
        <span className="text-[13px] font-medium">Mute All Sounds</span>
        <Switch checked={muted} onCheckedChange={toggleMute} />
      </div>
      <SoundMixer muted={muted} />
    </div>
  )
}
