"use client"

import { useEffect } from "react"
import { useSettings } from "@/hooks/use-settings"
import { playSound, stopSound, stopAll } from "@/lib/audio"

const SOUNDS = ["rain", "cafe", "fire", "lofi"] as const

const MASTER_VOLUME_KEY = "poromodo-master-volume"

function getMasterVolume(): number {
  try {
    const v = localStorage.getItem(MASTER_VOLUME_KEY)
    return v ? parseInt(v, 10) : 100
  } catch {
    return 100
  }
}

export function useAmbientSounds(muted: boolean, _isGuest?: boolean) {
  const s = useSettings()

  useEffect(() => {
    const master = getMasterVolume()
    const soundMap = {
      rain: { enabled: s.rainEnabled, volume: s.rainVolume },
      cafe: { enabled: s.cafeEnabled, volume: s.cafeVolume },
      fire: { enabled: s.fireEnabled, volume: s.fireVolume },
      lofi: { enabled: s.lofiEnabled, volume: s.lofiVolume },
    }
    SOUNDS.forEach(key => {
      const { enabled, volume: vol } = soundMap[key]
      const effectiveVol = (vol / 100) * (master / 100)

      if (muted || !enabled) {
        stopSound(key)
      } else {
        playSound(key, effectiveVol)
      }
    })
  }, [
    s.rainEnabled, s.cafeEnabled, s.fireEnabled, s.lofiEnabled,
    s.rainVolume, s.cafeVolume, s.fireVolume, s.lofiVolume,
    muted,
  ])

  useEffect(() => {
    return () => { stopAll() }
  }, [])
}
