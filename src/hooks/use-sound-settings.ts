"use client"

import { useSyncExternalStore, useCallback, useMemo } from "react"
import { trpc } from "@/lib/trpc"

type SoundKey = "rain" | "cafe" | "fire" | "lofi"

export interface SoundSettings {
  rainEnabled: boolean; rainVolume: number
  cafeEnabled: boolean; cafeVolume: number
  fireEnabled: boolean; fireVolume: number
  lofiEnabled: boolean; lofiVolume: number
}

const DEFAULTS: SoundSettings = {
  rainEnabled: false, rainVolume: 50,
  cafeEnabled: false, cafeVolume: 50,
  fireEnabled: false, fireVolume: 50,
  lofiEnabled: false, lofiVolume: 50,
}

const STORAGE_KEY = "poromodo-guest-sounds"

// --- Local store for guest users ---

let listeners: (() => void)[] = []
let snapshot: SoundSettings | null = null

function readLocalStorage(): SoundSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? { ...DEFAULTS, ...JSON.parse(raw) } : { ...DEFAULTS }
  } catch {
    return { ...DEFAULTS }
  }
}

function getSnapshot(): SoundSettings {
  if (!snapshot) snapshot = readLocalStorage()
  return snapshot
}

function getServerSnapshot(): SoundSettings {
  return DEFAULTS
}

function subscribe(cb: () => void) {
  listeners.push(cb)
  return () => { listeners = listeners.filter(l => l !== cb) }
}

function emitChange(partial: Partial<SoundSettings>) {
  const prev = getSnapshot()
  snapshot = { ...prev, ...partial }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot))
  listeners.forEach(l => l())
}

// --- Hook ---

function pick(source: Record<string, unknown>, key: SoundKey, suffix: "Enabled" | "Volume") {
  return source[`${key}${suffix}`] ?? DEFAULTS[`${key}${suffix}` as keyof SoundSettings]
}

export function useSoundSettings(isGuest: boolean) {
  const local = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)

  const { data: settings } = trpc.settings.get.useQuery(undefined, {
    staleTime: Infinity,
    enabled: !isGuest,
  })

  const utils = trpc.useUtils()
  const updateSettings = trpc.settings.update.useMutation({
    onMutate: async (input) => {
      await utils.settings.get.cancel()
      const prev = utils.settings.get.getData()
      if (prev) utils.settings.get.setData(undefined, { ...prev, ...input })
      return { prev }
    },
    onError: (_err, _input, context) => {
      if (context?.prev) utils.settings.get.setData(undefined, context.prev)
    },
    onSettled: () => utils.settings.get.invalidate(),
  })

  const source: SoundSettings = useMemo(() => isGuest
    ? local
    : {
        rainEnabled: pick(settings ?? {}, "rain", "Enabled") as boolean,
        rainVolume: pick(settings ?? {}, "rain", "Volume") as number,
        cafeEnabled: pick(settings ?? {}, "cafe", "Enabled") as boolean,
        cafeVolume: pick(settings ?? {}, "cafe", "Volume") as number,
        fireEnabled: pick(settings ?? {}, "fire", "Enabled") as boolean,
        fireVolume: pick(settings ?? {}, "fire", "Volume") as number,
        lofiEnabled: pick(settings ?? {}, "lofi", "Enabled") as boolean,
        lofiVolume: pick(settings ?? {}, "lofi", "Volume") as number,
      }
  , [isGuest, local, settings])

  const isEnabled = useCallback((key: SoundKey) => source[`${key}Enabled` as keyof SoundSettings] as boolean, [source])
  const getVolume = useCallback((key: SoundKey) => source[`${key}Volume` as keyof SoundSettings] as number, [source])

  const toggle = useCallback((key: SoundKey) => {
    const field = `${key}Enabled` as keyof SoundSettings
    if (isGuest) {
      emitChange({ [field]: !local[field] })
    } else {
      updateSettings.mutate({ [field]: !source[field] } as Parameters<typeof updateSettings.mutate>[0])
    }
  }, [isGuest, local, source, updateSettings])

  const setVolume = useCallback((key: SoundKey, vol: number) => {
    const field = `${key}Volume` as keyof SoundSettings
    if (isGuest) {
      emitChange({ [field]: vol })
    } else {
      updateSettings.mutate({ [field]: vol } as Parameters<typeof updateSettings.mutate>[0])
    }
  }, [isGuest, updateSettings])

  return { source, isEnabled, getVolume, toggle, setVolume }
}
