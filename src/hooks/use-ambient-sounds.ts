"use client"

import { useEffect } from "react"
import { useSettings, type SoundKey } from "@/hooks/use-settings"
import { playSound, stopSound, stopAll } from "@/lib/audio"

const SOUNDS: SoundKey[] = ["rain", "cafe", "fire", "lofi"]

export function useAmbientSounds(muted: boolean) {
  const s = useSettings()

  useEffect(() => {
    const soundMap: Record<SoundKey, { enabled: boolean; volume: number }> = {
      rain: { enabled: s.rainEnabled, volume: s.rainVolume },
      cafe: { enabled: s.cafeEnabled, volume: s.cafeVolume },
      fire: { enabled: s.fireEnabled, volume: s.fireVolume },
      lofi: { enabled: s.lofiEnabled, volume: s.lofiVolume },
    }
    SOUNDS.forEach(key => {
      const { enabled, volume: vol } = soundMap[key]
      const effectiveVol = (vol / 100) * (s.masterVolume / 100)

      if (muted || !enabled) {
        stopSound(key)
      } else {
        playSound(key, effectiveVol)
      }
    })
  }, [
    s.rainEnabled, s.cafeEnabled, s.fireEnabled, s.lofiEnabled,
    s.rainVolume, s.cafeVolume, s.fireVolume, s.lofiVolume,
    s.masterVolume,
    muted,
  ])

  useEffect(() => {
    return () => { stopAll() }
  }, [])
}
