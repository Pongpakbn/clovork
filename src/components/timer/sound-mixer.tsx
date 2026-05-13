"use client"

import { useRef } from "react"
import { trpc } from "@/lib/trpc"
import { setVolume as setWebVolume } from "@/lib/audio"
import { Slider } from "@/components/ui/slider"
import { Badge } from "@/components/ui/badge"

interface SoundMixerProps {
  muted: boolean
}

const SOUNDS = ["rain", "cafe", "fire", "lofi"] as const
type SoundKey = typeof SOUNDS[number]

const SOUND_META: Record<SoundKey, { icon: string; label: string }> = {
  rain:  { icon: "🌧️", label: "Rain" },
  cafe:  { icon: "☕", label: "Cafe" },
  fire:  { icon: "🔥", label: "Fireplace" },
  lofi:  { icon: "🎵", label: "Lofi Music" },
}

export function SoundMixer({ muted }: SoundMixerProps) {
  const utils = trpc.useUtils()
  const { data: settings } = trpc.settings.get.useQuery(undefined, { staleTime: Infinity })
  const updateSettings = trpc.settings.update.useMutation({
    onMutate: async (input) => {
      await utils.settings.get.cancel()
      const prev = utils.settings.get.getData()
      if (prev) {
        utils.settings.get.setData(undefined, { ...prev, ...input })
      }
      return { prev }
    },
    onError: (_err, _input, context) => {
      if (context?.prev) {
        utils.settings.get.setData(undefined, context.prev)
      }
    },
    onSettled: () => {
      utils.settings.get.invalidate()
    },
  })

  const volumeTimerRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({})

  const isEnabled = (key: SoundKey) => (settings?.[`${key}Enabled`] as boolean | undefined) ?? false
  const getVolume = (key: SoundKey) => (settings?.[`${key}Volume`] as number | undefined) ?? 50

  const toggle = (key: SoundKey) => {
    updateSettings.mutate({ [`${key}Enabled`]: !isEnabled(key) } as Parameters<typeof updateSettings.mutate>[0])
  }

  const handleVolume = (key: SoundKey, v: number[]) => {
    if (isEnabled(key) && !muted) {
      setWebVolume(key, v[0] / 100)
    }
    if (volumeTimerRef.current[key]) clearTimeout(volumeTimerRef.current[key])
    volumeTimerRef.current[key] = setTimeout(() => {
      updateSettings.mutate({ [`${key}Volume`]: v[0] } as Parameters<typeof updateSettings.mutate>[0])
    }, 500)
  }

  const allEnabled = SOUNDS.some(key => isEnabled(key))

  return (
    <div className="bg-card border rounded-xl p-4 shadow-sm space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Ambient Sounds</h3>
        {muted && <Badge variant="secondary">Muted</Badge>}
        {!muted && allEnabled && <Badge>Playing</Badge>}
      </div>

      {SOUNDS.map(key => (
        <div key={key} className="space-y-1.5">
          <div className="flex items-center justify-between">
            <button
              onClick={() => toggle(key)}
              className={`flex items-center gap-2 text-sm transition-opacity ${
                isEnabled(key) && !muted ? "opacity-100" : "opacity-50"
              }`}
            >
              <span>{SOUND_META[key].icon}</span>
              <span className="font-medium">{SOUND_META[key].label}</span>
            </button>
            <span className="text-xs text-muted-foreground font-mono">{getVolume(key)}%</span>
          </div>
          <Slider
            value={[getVolume(key)]}
            onValueChange={v => handleVolume(key, v)}
            max={100}
            step={5}
            disabled={muted}
          />
        </div>
      ))}
    </div>
  )
}
