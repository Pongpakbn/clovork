"use client"

import { TRAY_SOUNDS, SOUND_META, useSoundControls } from "@/hooks/use-sound-controls"
import { Slider } from "@/components/ui/slider"
import { Badge } from "@/components/ui/badge"
import { Check } from "lucide-react"
import { SoundArt } from "@/components/timer/sound-art"

interface SoundMixerProps {
  muted: boolean
}

export function SoundMixer({ muted }: SoundMixerProps) {
  const { masterVolume, isEnabled, getVolume, setMaster, setKeyVolume, toggle } = useSoundControls(muted)
  const anyEnabled = TRAY_SOUNDS.some(key => isEnabled(key))

  return (
    <div className="bg-card/35 border border-white/10 rounded-xl p-4 shadow-sm space-y-3">
      <div className="flex h-6 items-center justify-between">
        <h3 className="text-sm font-semibold">Ambient Sounds</h3>
        {muted && <Badge variant="secondary">Muted</Badge>}
        {!muted && anyEnabled && <Badge>Playing</Badge>}
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-muted-foreground">Master Volume</span>
          <span className="text-xs text-muted-foreground font-mono">{masterVolume}%</span>
        </div>
        <Slider
          value={[masterVolume]}
          onValueChange={v => setMaster(v[0])}
          max={100}
          step={5}
          disabled={muted}
        />
      </div>

      <div className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-4">
        {TRAY_SOUNDS.map(key => {
          const on = isEnabled(key)
          return (
            <div key={key} className="flex min-w-0 flex-col items-center gap-2">
              <button
                onClick={() => toggle(key)}
                className="group flex flex-col items-center gap-1.5 rounded-xl text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={`Toggle ${SOUND_META[key].label}`}
                aria-pressed={on}
              >
                <span
                  className={`relative block h-16 w-16 rounded-full ring-2 transition-all sm:h-[72px] sm:w-[72px] ${
                    on && !muted ? "ring-foreground shadow-lg" : "ring-border/60 opacity-70 group-hover:opacity-100"
                  }`}
                >
                  <SoundArt sound={key} className="h-full w-full overflow-hidden rounded-full" />
                  {on && (
                    <span className="absolute -right-1 -top-1 grid h-5 w-5 place-items-center rounded-full bg-foreground text-background">
                      <Check className="h-3 w-3" strokeWidth={3} aria-hidden />
                    </span>
                  )}
                </span>
                <span className={`text-xs font-medium ${on && !muted ? "" : "text-muted-foreground"}`}>{SOUND_META[key].label}</span>
              </button>
              <Slider
                value={[getVolume(key)]}
                onValueChange={v => setKeyVolume(key, v[0])}
                max={100}
                step={5}
                disabled={muted}
                aria-label={`${SOUND_META[key].label} volume`}
                className="w-4/5"
              />
            </div>
          )
        })}
      </div>

    </div>
  )
}
