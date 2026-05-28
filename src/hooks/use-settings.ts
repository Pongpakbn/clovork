import { useReducer, useEffect, useRef, useCallback, useMemo, useState } from "react"
import { trpc } from "@/lib/trpc"
import { toast } from "sonner"
import type { AlarmType } from "@/lib/audio"
import type { MascotType } from "@/lib/mascots"
import type { TimerThemeType } from "@/lib/themes"
import { DEFAULT_SETTINGS } from "@/server/lib/defaults"

export interface SettingsState {
  workDuration: number
  shortBreakDuration: number
  longBreakDuration: number
  sessionsBeforeLongBreak: number
  dailyPomodoroGoal: number
  weeklyPomodoroGoal: number
  alarmSound: AlarmType
  backgroundId: string
  customBackgroundUrl: string
  autoStartTimer: boolean
  notificationsEnabled: boolean
  notifyWorkComplete: boolean
  notifyBreakComplete: boolean
  notifyIdleReminder: boolean
  clockFormat: "12h" | "24h"
  sessionNoteFrequency: "off" | "occasionally" | "always"
  mascot: MascotType
  customMascotUrl: string
  autoBreathingAfterBreak: boolean
  timerTheme: TimerThemeType
}

type Action =
  | { type: "SYNC"; payload: Record<string, unknown> }
  | { type: "SET"; key: keyof SettingsState; value: SettingsState[keyof SettingsState] }

const KEYS: (keyof SettingsState)[] = [
  "workDuration", "shortBreakDuration", "longBreakDuration", "sessionsBeforeLongBreak",
  "dailyPomodoroGoal", "weeklyPomodoroGoal", "alarmSound", "backgroundId",
  "customBackgroundUrl", "autoStartTimer", "notificationsEnabled", "notifyWorkComplete",
  "notifyBreakComplete", "notifyIdleReminder", "clockFormat", "sessionNoteFrequency",
  "mascot", "customMascotUrl", "autoBreathingAfterBreak", "timerTheme",
]

const initialState: SettingsState = {
  workDuration: DEFAULT_SETTINGS.workDuration,
  shortBreakDuration: DEFAULT_SETTINGS.shortBreakDuration,
  longBreakDuration: DEFAULT_SETTINGS.longBreakDuration,
  sessionsBeforeLongBreak: DEFAULT_SETTINGS.sessionsBeforeLongBreak,
  dailyPomodoroGoal: DEFAULT_SETTINGS.dailyPomodoroGoal,
  weeklyPomodoroGoal: DEFAULT_SETTINGS.weeklyPomodoroGoal,
  alarmSound: DEFAULT_SETTINGS.alarmSound as AlarmType,
  backgroundId: DEFAULT_SETTINGS.backgroundId,
  customBackgroundUrl: "",
  autoStartTimer: DEFAULT_SETTINGS.autoStartTimer,
  notificationsEnabled: DEFAULT_SETTINGS.notificationsEnabled,
  notifyWorkComplete: DEFAULT_SETTINGS.notifyWorkComplete,
  notifyBreakComplete: DEFAULT_SETTINGS.notifyBreakComplete,
  notifyIdleReminder: DEFAULT_SETTINGS.notifyIdleReminder,
  clockFormat: DEFAULT_SETTINGS.clockFormat as "12h" | "24h",
  sessionNoteFrequency: DEFAULT_SETTINGS.sessionNoteFrequency as "off" | "occasionally" | "always",
  mascot: DEFAULT_SETTINGS.mascot as MascotType,
  customMascotUrl: "",
  autoBreathingAfterBreak: DEFAULT_SETTINGS.autoBreathingAfterBreak,
  timerTheme: DEFAULT_SETTINGS.timerTheme as TimerThemeType,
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
  const { data: settings } = trpc.settings.get.useQuery(undefined, { staleTime: 60_000 })
  const utils = trpc.useUtils()
  const updateSettings = trpc.settings.update.useMutation({
    onSuccess: (data) => {
      if (data) utils.settings.get.setData(undefined, data)
      utils.settings.get.invalidate()
    },
    onError: () => toast.error("Failed to save"),
  })

  const [state, dispatch] = useReducer(reducer, initialState)
  const synced = useRef(false)

  useEffect(() => {
    if (settings && !synced.current) {
      synced.current = true
      dispatch({ type: "SYNC", payload: settings as Record<string, unknown> })
      setCustomUrlInput(settings.customBackgroundUrl ?? "")
      setCustomMascotUrlInput(settings.customMascotUrl ?? "")
    }
  }, [settings])

  const set = useCallback(<K extends keyof SettingsState>(key: K, value: SettingsState[K]) => {
    dispatch({ type: "SET", key, value })
    updateSettings.mutate({ [key]: value })
  }, [updateSettings])

  const debounceTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({})

  const debouncedUpdate = useCallback((key: string, value: unknown) => {
    if (debounceTimersRef.current[key]) clearTimeout(debounceTimersRef.current[key])
    debounceTimersRef.current[key] = setTimeout(() => updateSettings.mutate({ [key]: value }), 500)
  }, [updateSettings])

  const [customUrlInput, setCustomUrlInput] = useState("")
  const [customMascotUrlInput, setCustomMascotUrlInput] = useState("")

  const [isUploading, setIsUploading] = useState(false)
  const uploadFile = useCallback(async (file: File) => {
    setIsUploading(true)
    try {
      const form = new FormData()
      form.append("file", file)
      const res = await fetch("/api/upload", { method: "POST", body: form })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error ?? "Upload failed")
      }
      const { url } = await res.json()
      dispatch({ type: "SET", key: "customBackgroundUrl", value: url })
      setCustomUrlInput(url)
      updateSettings.mutate({ backgroundId: "custom", customBackgroundUrl: url })
      toast.success("Background uploaded")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed")
    } finally {
      setIsUploading(false)
    }
  }, [updateSettings])

  const durationSliders = useMemo(() => [
    { label: "Work", value: state.workDuration, setter: (v: number) => dispatch({ type: "SET", key: "workDuration", value: v }), key: "workDuration", min: 5, max: 60, step: 5 },
    { label: "Short Break", value: state.shortBreakDuration, setter: (v: number) => dispatch({ type: "SET", key: "shortBreakDuration", value: v }), key: "shortBreakDuration", min: 1, max: 15, step: 1 },
    { label: "Long Break", value: state.longBreakDuration, setter: (v: number) => dispatch({ type: "SET", key: "longBreakDuration", value: v }), key: "longBreakDuration", min: 5, max: 30, step: 5 },
    { label: "Sessions before long break", value: state.sessionsBeforeLongBreak, setter: (v: number) => dispatch({ type: "SET", key: "sessionsBeforeLongBreak", value: v }), key: "sessionsBeforeLongBreak", min: 2, max: 8, step: 1 },
  ], [state.workDuration, state.shortBreakDuration, state.longBreakDuration, state.sessionsBeforeLongBreak])

  const goalSliders = useMemo(() => [
    { label: "Daily goal", value: state.dailyPomodoroGoal, setter: (v: number) => dispatch({ type: "SET", key: "dailyPomodoroGoal", value: v }), key: "dailyPomodoroGoal", min: 1, max: 20, step: 1 },
    { label: "Weekly goal", value: state.weeklyPomodoroGoal, setter: (v: number) => dispatch({ type: "SET", key: "weeklyPomodoroGoal", value: v }), key: "weeklyPomodoroGoal", min: 7, max: 100, step: 1 },
  ], [state.dailyPomodoroGoal, state.weeklyPomodoroGoal])

  const saveCustomBackground = useCallback(() => {
    if (!customUrlInput.trim()) {
      toast.error("Please enter a URL")
      return
    }
    dispatch({ type: "SET", key: "customBackgroundUrl", value: customUrlInput })
    updateSettings.mutate(
      { backgroundId: "custom", customBackgroundUrl: customUrlInput },
      { onSuccess: () => toast.success("Background updated") },
    )
  }, [customUrlInput, updateSettings])

  const saveCustomMascotUrl = useCallback(() => {
    if (!customMascotUrlInput.trim()) {
      toast.error("Please enter a URL")
      return
    }
    dispatch({ type: "SET", key: "customMascotUrl", value: customMascotUrlInput })
    dispatch({ type: "SET", key: "mascot", value: "custom" as MascotType })
    updateSettings.mutate(
      { mascot: "custom", customMascotUrl: customMascotUrlInput },
      { onSuccess: () => toast.success("Companion updated") },
    )
  }, [customMascotUrlInput, updateSettings])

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
    setSessionNoteFrequency: (v: "off" | "occasionally" | "always") => set("sessionNoteFrequency", v),
    setMascot: (v: MascotType) => set("mascot", v),
    setAutoBreathingAfterBreak: (v: boolean) => set("autoBreathingAfterBreak", v),
    setTimerTheme: (v: TimerThemeType) => set("timerTheme", v),
  }), [set])

  return {
    ...state,
    ...namedSetters,
    set,
    debouncedUpdate,
    durationSliders,
    goalSliders,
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
