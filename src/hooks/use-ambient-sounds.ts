"use client"

import { useEffect } from "react"
import { useSoundSettings } from "@/hooks/use-sound-settings"
import { playSound, stopSound, stopAll } from "@/lib/audio"

const SOUNDS = ["rain", "cafe", "fire", "lofi"] as const
type SoundKey = typeof SOUNDS[number]

export function useAmbientSounds(muted: boolean, isGuest: boolean) {
  const { source, isEnabled, getVolume } = useSoundSettings(isGuest)

  useEffect(() => {
    SOUNDS.forEach(key => {
      const enabled = isEnabled(key)
      const vol = getVolume(key) / 100

      if (muted || !enabled) {
        stopSound(key)
      } else {
        playSound(key, vol)
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    source.rainEnabled, source.cafeEnabled, source.fireEnabled, source.lofiEnabled,
    source.rainVolume, source.cafeVolume, source.fireVolume, source.lofiVolume,
    muted, isEnabled, getVolume,
  ])

  useEffect(() => {
    return () => { stopAll() }
  }, [])
}
