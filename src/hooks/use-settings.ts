import { useReducer, useEffect, useRef, useCallback, useMemo, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import type { AlarmType } from "@/lib/audio"
import type { MascotType } from "@/lib/mascots"
import type { TimerThemeType } from "@/lib/themes"
import { DEFAULT_SETTINGS } from "@/lib/defaults"
import { db, qk, useSettingsQuery, type Settings } from "@/lib/store"

export type SoundKey = "rain" | "cafe" | "fire" | "lofi"

export interface SettingsState {
  workDuration: number
  shortBreakDuration: number
  longBreakDuration: number
  sessionsBeforeLongBreak: number
  alarmSound: AlarmType
  backgroundId: string
  customBackgroundUrl: string
  autoStartTimer: boolean
  notificationsEnabled: boolean
  notifyWorkComplete: boolean
  notifyBreakComplete: boolean
  notifyIdleReminder: boolean
  clockFormat: "12h" | "24h"
  mascot: MascotType
  customMascotUrl: string
  autoBreathingAfterBreak: boolean
  timerTheme: TimerThemeType
  rainEnabled: boolean
  rainVolume: number
  cafeEnabled: boolean
  cafeVolume: number
  fireEnabled: boolean
  fireVolume: number
  lofiEnabled: boolean
  lofiVolume: number
  masterVolume: number
}

type Action =
  | { type: "SYNC"; payload: Record<string, unknown> }
  | { type: "SET"; key: keyof SettingsState; value: SettingsState[keyof SettingsState] }

const KEYS: (keyof SettingsState)[] = [
  "workDuration", "shortBreakDuration", "longBreakDuration", "sessionsBeforeLongBreak",
  "alarmSound", "backgroundId",
  "customBackgroundUrl", "autoStartTimer", "notificationsEnabled", "notifyWorkComplete",
  "notifyBreakComplete", "notifyIdleReminder", "clockFormat",
  "mascot", "customMascotUrl", "autoBreathingAfterBreak", "timerTheme",
  "rainEnabled", "rainVolume", "cafeEnabled", "cafeVolume",
  "fireEnabled", "fireVolume", "lofiEnabled", "lofiVolume", "masterVolume",
]

const initialState: SettingsState = {
  workDuration: DEFAULT_SETTINGS.workDuration,
  shortBreakDuration: DEFAULT_SETTINGS.shortBreakDuration,
  longBreakDuration: DEFAULT_SETTINGS.longBreakDuration,
  sessionsBeforeLongBreak: DEFAULT_SETTINGS.sessionsBeforeLongBreak,
  alarmSound: DEFAULT_SETTINGS.alarmSound as AlarmType,
  backgroundId: DEFAULT_SETTINGS.backgroundId,
  customBackgroundUrl: "",
  autoStartTimer: DEFAULT_SETTINGS.autoStartTimer,
  notificationsEnabled: DEFAULT_SETTINGS.notificationsEnabled,
  notifyWorkComplete: DEFAULT_SETTINGS.notifyWorkComplete,
  notifyBreakComplete: DEFAULT_SETTINGS.notifyBreakComplete,
  notifyIdleReminder: DEFAULT_SETTINGS.notifyIdleReminder,
  clockFormat: DEFAULT_SETTINGS.clockFormat as "12h" | "24h",
  mascot: DEFAULT_SETTINGS.mascot as MascotType,
  customMascotUrl: "",
  autoBreathingAfterBreak: DEFAULT_SETTINGS.autoBreathingAfterBreak,
  timerTheme: DEFAULT_SETTINGS.timerTheme as TimerThemeType,
  rainEnabled: DEFAULT_SETTINGS.rainEnabled,
  rainVolume: DEFAULT_SETTINGS.rainVolume,
  cafeEnabled: DEFAULT_SETTINGS.cafeEnabled,
  cafeVolume: DEFAULT_SETTINGS.cafeVolume,
  fireEnabled: DEFAULT_SETTINGS.fireEnabled,
  fireVolume: DEFAULT_SETTINGS.fireVolume,
  lofiEnabled: DEFAULT_SETTINGS.lofiEnabled,
  lofiVolume: DEFAULT_SETTINGS.lofiVolume,
  masterVolume: DEFAULT_SETTINGS.masterVolume,
}

function reducer(state: SettingsState, action: Action): SettingsState {
  if (action.type === "SYNC") {
    const next = { ...state }
    for (const k of KEYS) (next as Record<string, unknown>)[k] = action.payload[k] ?? initialState[k]
    return next
  }
  return { ...state, [action.key]: action.value }
}

export function useSettings() {
  const qc = useQueryClient()
  const { data: settings } = useSettingsQuery()

  const persist = useCallback((patch: Partial<Settings>) => {
    db.updateSettings(patch)
    qc.invalidateQueries({ queryKey: qk.settings })
  }, [qc])

  const [state, dispatch] = useReducer(reducer, initialState)
  const synced = useRef(false)

  useEffect(() => {
    if (settings && !synced.current) {
      synced.current = true
      dispatch({ type: "SYNC", payload: settings as unknown as Record<string, unknown> })
      setCustomUrlInput(settings.customBackgroundUrl ?? "")
      setCustomMascotUrlInput(settings.customMascotUrl ?? "")
    }
  }, [settings])

  const set = useCallback(<K extends keyof SettingsState>(key: K, value: SettingsState[K]) => {
    dispatch({ type: "SET", key, value })
    persist({ [key]: value } as Partial<Settings>)
  }, [persist])

  const debounceTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({})

  const debouncedUpdate = useCallback((key: string, value: unknown) => {
    if (debounceTimersRef.current[key]) clearTimeout(debounceTimersRef.current[key])
    debounceTimersRef.current[key] = setTimeout(() => persist({ [key]: value } as Partial<Settings>), 500)
  }, [persist])

  const [customUrlInput, setCustomUrlInput] = useState("")
  const [customMascotUrlInput, setCustomMascotUrlInput] = useState("")

  const [isUploading, setIsUploading] = useState(false)
  const uploadFile = useCallback(async (file: File) => {
    setIsUploading(true)
    try {
      if (file.size > 1.5 * 1024 * 1024) {
        throw new Error("Image too large (max 1.5 MB)")
      }
      const dataUrl: string = await new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result as string)
        reader.onerror = () => reject(new Error("Failed to read file"))
        reader.readAsDataURL(file)
      })
      persist({ backgroundId: "custom", customBackgroundUrl: dataUrl })
      dispatch({ type: "SET", key: "customBackgroundUrl", value: dataUrl })
      setCustomUrlInput(dataUrl)
      toast.success("Background uploaded")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed")
    } finally {
      setIsUploading(false)
    }
  }, [persist])

  const durationSliders = useMemo(() => [
    { label: "Work", value: state.workDuration, setter: (v: number) => dispatch({ type: "SET", key: "workDuration", value: v }), key: "workDuration", min: 5, max: 60, step: 5 },
    { label: "Short Break", value: state.shortBreakDuration, setter: (v: number) => dispatch({ type: "SET", key: "shortBreakDuration", value: v }), key: "shortBreakDuration", min: 1, max: 15, step: 1 },
    { label: "Long Break", value: state.longBreakDuration, setter: (v: number) => dispatch({ type: "SET", key: "longBreakDuration", value: v }), key: "longBreakDuration", min: 5, max: 30, step: 5 },
    { label: "Sessions before long break", value: state.sessionsBeforeLongBreak, setter: (v: number) => dispatch({ type: "SET", key: "sessionsBeforeLongBreak", value: v }), key: "sessionsBeforeLongBreak", min: 2, max: 8, step: 1 },
  ], [state.workDuration, state.shortBreakDuration, state.longBreakDuration, state.sessionsBeforeLongBreak])

  const saveCustomBackground = useCallback(() => {
    if (!customUrlInput.trim()) {
      toast.error("Please enter a URL")
      return
    }
    dispatch({ type: "SET", key: "customBackgroundUrl", value: customUrlInput })
    persist({ backgroundId: "custom", customBackgroundUrl: customUrlInput })
    toast.success("Background updated")
  }, [customUrlInput, persist])

  const saveCustomMascotUrl = useCallback(() => {
    if (!customMascotUrlInput.trim()) {
      toast.error("Please enter a URL")
      return
    }
    dispatch({ type: "SET", key: "customMascotUrl", value: customMascotUrlInput })
    dispatch({ type: "SET", key: "mascot", value: "custom" as MascotType })
    persist({ mascot: "custom", customMascotUrl: customMascotUrlInput })
    toast.success("Companion updated")
  }, [customMascotUrlInput, persist])

  const setNotificationsEnabled = useCallback((v: boolean) => {
    if (v && typeof window !== "undefined" && "Notification" in window) {
      if (Notification.permission === "denied") {
        toast.error("Notifications blocked", { description: "Enable them in your browser's site settings (click the lock icon in the address bar)." })
        return
      }
      if (Notification.permission === "default") {
        Notification.requestPermission().then(result => {
          if (result === "denied") {
            toast.error("Notification permission denied")
            return
          }
          set("notificationsEnabled", true)
        })
        return
      }
    }
    set("notificationsEnabled", v)
  }, [set])

  const namedSetters = useMemo(() => ({
    setAlarmSound: (v: AlarmType) => set("alarmSound", v),
    setBackgroundId: (v: string) => set("backgroundId", v),
    setAutoStartTimer: (v: boolean) => set("autoStartTimer", v),
    setNotifyWorkComplete: (v: boolean) => set("notifyWorkComplete", v),
    setNotifyBreakComplete: (v: boolean) => set("notifyBreakComplete", v),
    setNotifyIdleReminder: (v: boolean) => set("notifyIdleReminder", v),
    setClockFormat: (v: "12h" | "24h") => set("clockFormat", v),
    setMascot: (v: MascotType) => set("mascot", v),
    setAutoBreathingAfterBreak: (v: boolean) => set("autoBreathingAfterBreak", v),
    setTimerTheme: (v: TimerThemeType) => set("timerTheme", v),
    setMasterVolume: (v: number) => set("masterVolume", v),
  }), [set])

  const toggleSound = useCallback((key: SoundKey) => {
    const ek = `${key}Enabled` as keyof SettingsState
    set(ek, !state[ek] as never)
  }, [state, set])

  const setSoundVolume = useCallback((key: SoundKey, vol: number) => {
    const vk = `${key}Volume` as keyof SettingsState
    dispatch({ type: "SET", key: vk, value: vol })
    debouncedUpdate(vk as string, vol)
  }, [debouncedUpdate])

  return {
    ...state,
    ...namedSetters,
    set,
    debouncedUpdate,
    durationSliders,
    toggleSound,
    setSoundVolume,
    customUrlInput,
    setCustomUrlInput,
    saveCustomBackground,
    customMascotUrlInput,
    setCustomMascotUrlInput,
    saveCustomMascotUrl,
    setNotificationsEnabled,
    uploadFile,
    isUploading,
  }
}
