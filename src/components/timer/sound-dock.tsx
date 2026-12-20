"use client"

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { SoundMixer } from "@/components/timer/sound-mixer"
import { SoundArt } from "@/components/timer/sound-art"
import { DOCK_CIRCLE, DOCK_PILL } from "@/components/timer/dock-styles"
import { useSessionState } from "@/hooks/use-session-state"
import { TRAY_SOUNDS, SOUND_META, useSoundControls } from "@/hooks/use-sound-controls"
import { AudioLines, VolumeX } from "lucide-react"

/**
 * The sounds group of the bottom bar: a round picture for every sound that is on, each with its own
 * volume slider, plus a button that opens the full tray (master volume, mute, every sound) above it.
 */
export function SoundDock() {
  const { muted, toggleMute } = useSessionState()
  const c = useSoundControls(muted)
  const active = TRAY_SOUNDS.filter(key => c.isEnabled(key))

  return (
    <div className={`${DOCK_PILL} flex items-end gap-2 px-3 py-2`}>
      {active.map(key => (
        <div key={key} className="flex w-14 flex-col items-center gap-1.5">
          <button
            type="button"
            onClick={() => c.toggle(key)}
            aria-label={`Turn off ${SOUND_META[key].label}`}
            title={`${SOUND_META[key].label} — click to turn off`}
            className={`block size-11 rounded-full ring-2 transition-all focus-visible:outline-none focus-visible:ring-ring ${
              muted ? "opacity-50 ring-border/60" : "ring-foreground"
            }`}
          >
            <SoundArt sound={key} className="h-full w-full overflow-hidden rounded-full" />
          </button>
          <Slider
            value={[c.getVolume(key)]}
            onValueChange={v => c.setKeyVolume(key, v[0])}
            max={100}
            step={5}
            disabled={muted}
            aria-label={`${SOUND_META[key].label} volume`}
            className="w-12"
          />
        </div>
      ))}
      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label="Ambient sounds"
            className={`flex shrink-0 flex-col items-center gap-0.5 focus-visible:outline-none ${muted ? "text-muted-foreground" : "text-foreground"}`}
          >
            <span className={`${DOCK_CIRCLE} relative flex items-center justify-center`}>
              {muted ? <VolumeX className="size-5" /> : <AudioLines className="size-5" />}
              {active.length > 0 && (
                <span className="absolute -right-1 -top-1 grid size-4 place-items-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground">{active.length}</span>
              )}
            </span>
            <span className="text-[11px] font-medium">Sounds</span>
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-[min(34rem,calc(100vw-2rem))] p-4" align="center" side="top" sideOffset={12}>
          <div className="mb-3 flex items-center justify-between border-b pb-2">
            <span className="text-[13px] font-medium">Mute all</span>
            <Switch checked={muted} onCheckedChange={toggleMute} aria-label="Mute all" />
          </div>
          <SoundMixer muted={muted} />
        </PopoverContent>
      </Popover>
    </div>
  )
}
