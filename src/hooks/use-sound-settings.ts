import { useReducer, useEffect, useRef, useCallback } from "react"
import { trpc } from "@/lib/trpc"
import { DEFAULT_SETTINGS } from "@/server/lib/defaults"

export type SoundKey = "rain" | "cafe" | "fire" | "lofi"

interface SoundState {
  rainEnabled: boolean; rainVolume: number
  cafeEnabled: boolean; cafeVolume: number
  fireEnabled: boolean; fireVolume: number
  lofiEnabled: boolean; lofiVolume: number
}

const KEYS: (keyof SoundState)[] = [
  "rainEnabled", "rainVolume", "cafeEnabled", "cafeVolume",
  "fireEnabled", "fireVolume", "lofiEnabled", "lofiVolume",
]

const defaults: SoundState = {
  rainEnabled: DEFAULT_SETTINGS.rainEnabled, rainVolume: DEFAULT_SETTINGS.rainVolume,
  cafeEnabled: DEFAULT_SETTINGS.cafeEnabled, cafeVolume: DEFAULT_SETTINGS.cafeVolume,
  fireEnabled: DEFAULT_SETTINGS.fireEnabled, fireVolume: DEFAULT_SETTINGS.fireVolume,
  lofiEnabled: DEFAULT_SETTINGS.lofiEnabled, lofiVolume: DEFAULT_SETTINGS.lofiVolume,
}

type Action = { type: "SYNC"; payload: Record<string, unknown> } | { type: "SET"; key: keyof SoundState; value: unknown }

function reducer(state: SoundState, action: Action): SoundState {
  if (action.type === "SYNC") {
    const next = { ...state }
    for (const k of KEYS) (next as Record<string, unknown>)[k] = action.payload[k] ?? defaults[k]
    return next
  }
  return { ...state, [action.key]: action.value }
}

export function useSoundSettings() {
  const { data: settings } = trpc.settings.get.useQuery(undefined, { staleTime: 60_000 })
  const utils = trpc.useUtils()
  const updateSettings = trpc.settings.update.useMutation({
    onSuccess: (data) => {
      if (data) utils.settings.get.setData(undefined, data)
      utils.settings.get.invalidate()
    },
  })

  const [state, dispatch] = useReducer(reducer, defaults)
  const synced = useRef(false)

  useEffect(() => {
    if (settings && !synced.current) {
      synced.current = true
      dispatch({ type: "SYNC", payload: settings as Record<string, unknown> })
    }
  }, [settings])

  const stateRef = useRef(state)
  useEffect(() => { stateRef.current = state }, [state])

  const debounceRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({})

  const toggleSound = useCallback((key: SoundKey) => {
    const ek = `${key}Enabled` as keyof SoundState
    const next = !(stateRef.current[ek] as boolean)
    dispatch({ type: "SET", key: ek, value: next })
    updateSettings.mutate({ [ek]: next })
  }, [updateSettings])

  const setSoundVolume = useCallback((key: SoundKey, vol: number) => {
    const vk = `${key}Volume` as keyof SoundState
    dispatch({ type: "SET", key: vk, value: vol })
    if (debounceRef.current[vk]) clearTimeout(debounceRef.current[vk])
    debounceRef.current[vk] = setTimeout(() => updateSettings.mutate({ [vk]: vol }), 500)
  }, [updateSettings])

  return { ...state, toggleSound, setSoundVolume }
}
