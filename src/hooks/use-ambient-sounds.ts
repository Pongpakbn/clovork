"use client"

import { useEffect } from "react"
import { useSettings, type SoundKey } from "@/hooks/use-settings"
import { playSound, stopSound, stopAll, suspendYouTube, setYouTubeUrl, setYouTubeQueue } from "@/lib/audio"

const SOUNDS: SoundKey[] = ["rain", "cafe", "fire", "lofi", "youtube"]

export function useAmbientSounds(muted: boolean) {
  const s = useSettings()

  useEffect(() => {
    // audio.ts can't read settings itself (circular import), so the link is
    // mirrored in on every pass — a changed URL reaches the player here.
    setYouTubeUrl(s.youtubeUrl ?? "")
    setYouTubeQueue(s.youtubeQueue ?? [])
    const soundMap: Record<SoundKey, { enabled: boolean; volume: number }> = {
      rain: { enabled: s.rainEnabled, volume: s.rainVolume },
      cafe: { enabled: s.cafeEnabled, volume: s.cafeVolume },
      fire: { enabled: s.fireEnabled, volume: s.fireVolume },
      lofi: { enabled: s.lofiEnabled, volume: s.lofiVolume },
      youtube: { enabled: s.youtubeEnabled, volume: s.youtubeVolume },
    }
    SOUNDS.forEach(key => {
      const { enabled, volume: vol } = soundMap[key]
      const effectiveVol = (vol / 100) * (s.masterVolume / 100)

      if (key === "youtube" && muted && enabled) {
        suspendYouTube()
      } else if (muted || !enabled) {
        stopSound(key)
      } else {
        playSound(key, effectiveVol)
      }
    })
  }, [
    s.rainEnabled, s.cafeEnabled, s.fireEnabled, s.lofiEnabled, s.youtubeEnabled,
    s.rainVolume, s.cafeVolume, s.fireVolume, s.lofiVolume, s.youtubeVolume,
    s.youtubeUrl,
    s.youtubeQueue,
    s.masterVolume,
    muted,
  ])

  useEffect(() => {
    return () => { stopAll() }
  }, [])
}
