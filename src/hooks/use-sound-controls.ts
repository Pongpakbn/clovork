"use client"

import { useSettings, type SoundKey } from "@/hooks/use-settings"
import { playSound, stopSound, setVolume as setWebVolume } from "@/lib/audio"

export const SOUNDS: SoundKey[] = ["rain", "cafe", "fire", "lofi", "youtube"]

// The sounds shown in the ambient tray and the bottom bar. YouTube is music, not ambience: it has its
// own Music button and player, so it is left out here (but still counts for master volume below).
export const TRAY_SOUNDS: SoundKey[] = SOUNDS.filter(key => key !== "youtube")

export const SOUND_META: Record<SoundKey, { label: string }> = {
  rain: { label: "Rain" },
  cafe: { label: "Cafe" },
  fire: { label: "Fireplace" },
  lofi: { label: "Lofi Music" },
  youtube: { label: "YouTube" },
}

/**
 * Enable / volume / toggle logic for the ambient sounds, shared by the full tray (SoundMixer) and the
 * compact row of active sounds in the bottom bar, so both always behave the same way.
 */
export function useSoundControls(muted: boolean) {
  const s = useSettings()

  const isEnabled = (key: SoundKey): boolean => {
    const map: Record<SoundKey, boolean> = { rain: s.rainEnabled, cafe: s.cafeEnabled, fire: s.fireEnabled, lofi: s.lofiEnabled, youtube: s.youtubeEnabled }
    return map[key]
  }

  const getVolume = (key: SoundKey): number => {
    const map: Record<SoundKey, number> = { rain: s.rainVolume, cafe: s.cafeVolume, fire: s.fireVolume, lofi: s.lofiVolume, youtube: s.youtubeVolume }
    return map[key]
  }

  const setMaster = (vol: number) => {
    s.setMasterVolume(vol)
    if (!muted) {
      SOUNDS.forEach(key => {
        if (isEnabled(key)) setWebVolume(key, (getVolume(key) / 100) * (vol / 100))
      })
    }
  }

  const setKeyVolume = (key: SoundKey, value: number) => {
    if (isEnabled(key) && !muted) setWebVolume(key, (value / 100) * (s.masterVolume / 100))
    s.setSoundVolume(key, value)
  }

  const toggle = (key: SoundKey) => {
    const willEnable = !isEnabled(key)
    s.toggleSound(key)
    if (muted) return
    if (willEnable) playSound(key, (getVolume(key) / 100) * (s.masterVolume / 100))
    else stopSound(key)
  }

  return { masterVolume: s.masterVolume, isEnabled, getVolume, setMaster, setKeyVolume, toggle }
}
