"use client"

import { useEffect } from "react"
import { trpc } from "@/lib/trpc"
import { playSound, stopSound, stopAll } from "@/lib/audio"

const SOUNDS = ["rain", "cafe", "fire", "lofi"] as const
type SoundKey = typeof SOUNDS[number]

export function useAmbientSounds(muted: boolean) {
  const { data: settings } = trpc.settings.get.useQuery(undefined, { staleTime: Infinity })

  useEffect(() => {
    if (!settings) return

    SOUNDS.forEach(key => {
      const enabled = settings[`${key}Enabled` as keyof typeof settings] as boolean | undefined ?? false
      const vol = ((settings[`${key}Volume` as keyof typeof settings] as number | undefined) ?? 50) / 100

      if (muted || !enabled) {
        stopSound(key)
      } else {
        playSound(key, vol)
      }
    })
  }, [
    settings?.rainEnabled, settings?.cafeEnabled, settings?.fireEnabled, settings?.lofiEnabled,
    settings?.rainVolume, settings?.cafeVolume, settings?.fireVolume, settings?.lofiVolume,
    muted,
  ])

  useEffect(() => {
    return () => { stopAll() }
  }, [])
}
