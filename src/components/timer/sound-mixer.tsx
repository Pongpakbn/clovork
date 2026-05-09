"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { trpc } from "@/lib/trpc"
import { playSound, stopSound, setVolume as setWebVolume, stopAll } from "@/lib/audio"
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
    onSuccess: () => utils.settings.get.invalidate(),
  })

  const [enabled, setEnabled] = useState<Record<SoundKey, boolean>>({
    rain: false,
    cafe: false,
    fire: false,
    lofi: false,
  })
  const [volumes, setVolumes] = useState<Record<SoundKey, number>>({
    rain: 50,
    cafe: 50,
    fire: 50,
    lofi: 50,
  })

  const settingsSyncedRef = useRef(false)
  const volumeTimerRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({})

  // Sync enabled state from settings only on first load
  useEffect(() => {
    if (!settings || settingsSyncedRef.current) return
    settingsSyncedRef.current = true
    setEnabled({
      rain: settings.rainEnabled ?? false,
      cafe: settings.cafeEnabled ?? false,
      fire: settings.fireEnabled ?? false,
      lofi: settings.lofiEnabled ?? false,
    })
  }, [settings])

  const volumeSyncedRef = useRef(false)

  useEffect(() => {
    if (!settings || volumeSyncedRef.current) return
    volumeSyncedRef.current = true
    setVolumes({
      rain: settings.rainVolume ?? 50,
      cafe: settings.cafeVolume ?? 50,
      fire: settings.fireVolume ?? 50,
      lofi: settings.lofiVolume ?? 50,
    })
  }, [settings])

  // Stable play/stop handler — functions are module-level stable references
  const applySounds = useCallback(() => {
    SOUNDS.forEach(key => {
      if (muted || !enabled[key]) {
        stopSound(key)
      } else {
        playSound(key, volumes[key] / 100)
      }
    })
  }, [enabled, muted, volumes])

  // Stable volume update handler
  const applyVolumes = useCallback(() => {
    SOUNDS.forEach(key => {
      if (enabled[key] && !muted) {
        setWebVolume(key, volumes[key] / 100)
      }
    })
  }, [enabled, muted, volumes])

  useEffect(() => { applySounds() }, [applySounds])
  useEffect(() => { applyVolumes() }, [applyVolumes])

  // Cleanup on unmount
  useEffect(() => {
    return () => stopAll()
  }, [])

  const toggle = (key: SoundKey) => {
    const next = { ...enabled, [key]: !enabled[key] }
    setEnabled(next)
    updateSettings.mutate({ [`${key}Enabled`]: next[key], [`${key}Volume`]: volumes[key] } as Parameters<typeof updateSettings.mutate>[0])
  }

  const handleVolume = (key: SoundKey, v: number[]) => {
    setVolumes(prev => ({ ...prev, [key]: v[0] }))
    if (enabled[key] && !muted) setWebVolume(key, v[0] / 100)
    if (volumeTimerRef.current[key]) clearTimeout(volumeTimerRef.current[key])
    volumeTimerRef.current[key] = setTimeout(() => {
      updateSettings.mutate({ [`${key}Volume`]: v[0] } as Parameters<typeof updateSettings.mutate>[0])
    }, 500)
  }

  const allEnabled = SOUNDS.some(key => enabled[key])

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
                enabled[key] && !muted ? "opacity-100" : "opacity-50"
              }`}
            >
              <span>{SOUND_META[key].icon}</span>
              <span className="font-medium">{SOUND_META[key].label}</span>
            </button>
            <span className="text-xs text-muted-foreground font-mono">{volumes[key]}%</span>
          </div>
          <Slider
            value={[volumes[key]]}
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
