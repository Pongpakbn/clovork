import { useEffect, useState, useRef, useCallback } from "react"
import { trpc } from "@/lib/trpc"
import { toast } from "sonner"
import type { AlarmType } from "@/lib/audio"
import type { MascotType } from "@/lib/mascots"
import type { TimerThemeType } from "@/lib/themes"
import { DEFAULT_SETTINGS } from "@/server/lib/defaults"

type SoundKey = "rain" | "cafe" | "fire" | "lofi"

export function useSettings() {
  const { data: settings, refetch } = trpc.settings.get.useQuery(undefined, {
    staleTime: 60_000,
  })
  const utils = trpc.useUtils()
  const updateSettings = trpc.settings.update.useMutation({
    onSuccess: (data) => {
      if (data) {
        utils.settings.get.setData(undefined, data)
      }
      utils.settings.get.invalidate()
    },
    onError: () => toast.error("Failed to save"),
  })

  const exportAll = trpc.data.exportAll.useMutation({
    onSuccess: (data) => {
      const json = JSON.stringify(data, null, 2)
      const blob = new Blob([json], { type: "application/json" })
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `poromodo-backup-${new Date().toISOString().split("T")[0]}.json`
      a.click()
      URL.revokeObjectURL(url)
      toast.success(`Backup exported: ${data.tasks.length} tasks, ${data.sessions.length} sessions, ${data.columns.length} columns`)
    },
    onError: () => toast.error("Export failed"),
  })

  const importAll = trpc.data.importAll.useMutation({
    onSuccess: (res) => {
      const msg = `Restored ${res.imported.tasks} tasks and ${res.imported.sessions} sessions`
      if (res.imported.skippedTaskTags > 0) {
        toast.success(`${msg}. ${res.imported.skippedTaskTags} task-tag links skipped due to missing references.`)
      } else {
        toast.success(msg)
      }
      refetch()
    },
    onError: (err) => {
      const msg = err.message ?? "Import failed"
      toast.error(msg, { duration: 8000 })
    },
  })

  const debounceTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({})

  const debouncedUpdate = useCallback((key: string, value: unknown) => {
    if (debounceTimersRef.current[key]) clearTimeout(debounceTimersRef.current[key])
    debounceTimersRef.current[key] = setTimeout(() => updateSettings.mutate({ [key]: value }), 500)
  }, [updateSettings])

  const [workDuration, setWorkDuration] = useState<number>(DEFAULT_SETTINGS.workDuration)
  const [shortBreak, setShortBreak] = useState<number>(DEFAULT_SETTINGS.shortBreakDuration)
  const [longBreak, setLongBreak] = useState<number>(DEFAULT_SETTINGS.longBreakDuration)
  const [sessionsBeforeLongBreak, setSessionsBeforeLongBreak] = useState<number>(DEFAULT_SETTINGS.sessionsBeforeLongBreak)
  const [dailyGoal, setDailyGoal] = useState<number>(DEFAULT_SETTINGS.dailyPomodoroGoal)
  const [weeklyGoal, setWeeklyGoal] = useState<number>(DEFAULT_SETTINGS.weeklyPomodoroGoal)
  const [alarmSound, setAlarmSound] = useState<AlarmType>(DEFAULT_SETTINGS.alarmSound as AlarmType)
  const [backgroundId, setBackgroundId] = useState<string>(DEFAULT_SETTINGS.backgroundId)
  const [, setCustomBackgroundUrl] = useState("")
  const [customUrlInput, setCustomUrlInput] = useState("")
  const [autoStartTimer, setAutoStartTimer] = useState<boolean>(DEFAULT_SETTINGS.autoStartTimer)
  const [notificationsEnabled, setNotificationsEnabled] = useState<boolean>(DEFAULT_SETTINGS.notificationsEnabled)
  const [notifyWorkComplete, setNotifyWorkComplete] = useState<boolean>(DEFAULT_SETTINGS.notifyWorkComplete)
  const [notifyBreakComplete, setNotifyBreakComplete] = useState<boolean>(DEFAULT_SETTINGS.notifyBreakComplete)
  const [notifyIdleReminder, setNotifyIdleReminder] = useState<boolean>(DEFAULT_SETTINGS.notifyIdleReminder)
  const [clockFormat, setClockFormat] = useState<"12h" | "24h">(DEFAULT_SETTINGS.clockFormat)
  const [sessionNoteFrequency, setSessionNoteFrequency] = useState<"off" | "occasionally" | "always">(DEFAULT_SETTINGS.sessionNoteFrequency)
  const [mascot, setMascot] = useState<MascotType>(DEFAULT_SETTINGS.mascot as MascotType)
  const [customMascotUrl, setCustomMascotUrl] = useState("")
  const [customMascotUrlInput, setCustomMascotUrlInput] = useState("")
  const [autoBreathingAfterBreak, setAutoBreathingAfterBreak] = useState<boolean>(DEFAULT_SETTINGS.autoBreathingAfterBreak)
  const [timerTheme, setTimerThemeState] = useState<TimerThemeType>(DEFAULT_SETTINGS.timerTheme as TimerThemeType)
  const settingsSyncedRef = useRef(false)

  // Sound settings
  const [rainEnabled, setRainEnabled] = useState<boolean>(DEFAULT_SETTINGS.rainEnabled)
  const [rainVolume, setRainVolume] = useState<number>(DEFAULT_SETTINGS.rainVolume)
  const [cafeEnabled, setCafeEnabled] = useState<boolean>(DEFAULT_SETTINGS.cafeEnabled)
  const [cafeVolume, setCafeVolume] = useState<number>(DEFAULT_SETTINGS.cafeVolume)
  const [fireEnabled, setFireEnabled] = useState<boolean>(DEFAULT_SETTINGS.fireEnabled)
  const [fireVolume, setFireVolume] = useState<number>(DEFAULT_SETTINGS.fireVolume)
  const [lofiEnabled, setLofiEnabled] = useState<boolean>(DEFAULT_SETTINGS.lofiEnabled)
  const [lofiVolume, setLofiVolume] = useState<number>(DEFAULT_SETTINGS.lofiVolume)

  useEffect(() => {
    if (settings && !settingsSyncedRef.current) {
      settingsSyncedRef.current = true
      setWorkDuration(settings.workDuration ?? DEFAULT_SETTINGS.workDuration)
      setShortBreak(settings.shortBreakDuration ?? DEFAULT_SETTINGS.shortBreakDuration)
      setLongBreak(settings.longBreakDuration ?? DEFAULT_SETTINGS.longBreakDuration)
      setSessionsBeforeLongBreak(settings.sessionsBeforeLongBreak ?? DEFAULT_SETTINGS.sessionsBeforeLongBreak)
      setDailyGoal(settings.dailyPomodoroGoal ?? DEFAULT_SETTINGS.dailyPomodoroGoal)
      setWeeklyGoal(settings.weeklyPomodoroGoal ?? DEFAULT_SETTINGS.weeklyPomodoroGoal)
      setAlarmSound((settings.alarmSound ?? DEFAULT_SETTINGS.alarmSound) as AlarmType)
      setBackgroundId(settings.backgroundId ?? DEFAULT_SETTINGS.backgroundId)
      setCustomBackgroundUrl(settings.customBackgroundUrl ?? "")
      setCustomUrlInput(settings.customBackgroundUrl ?? "")
      setAutoStartTimer(settings.autoStartTimer ?? DEFAULT_SETTINGS.autoStartTimer)
      setNotificationsEnabled(settings.notificationsEnabled ?? DEFAULT_SETTINGS.notificationsEnabled)
      setNotifyWorkComplete(settings.notifyWorkComplete ?? DEFAULT_SETTINGS.notifyWorkComplete)
      setNotifyBreakComplete(settings.notifyBreakComplete ?? DEFAULT_SETTINGS.notifyBreakComplete)
      setNotifyIdleReminder(settings.notifyIdleReminder ?? DEFAULT_SETTINGS.notifyIdleReminder)
      setClockFormat((settings.clockFormat ?? DEFAULT_SETTINGS.clockFormat) as "12h" | "24h")
      setSessionNoteFrequency((settings.sessionNoteFrequency ?? DEFAULT_SETTINGS.sessionNoteFrequency) as "off" | "occasionally" | "always")
      setMascot((settings.mascot ?? DEFAULT_SETTINGS.mascot) as MascotType)
      setCustomMascotUrl(settings.customMascotUrl ?? "")
      setCustomMascotUrlInput(settings.customMascotUrl ?? "")
      setAutoBreathingAfterBreak(settings.autoBreathingAfterBreak ?? DEFAULT_SETTINGS.autoBreathingAfterBreak)
      setTimerThemeState((settings.timerTheme ?? DEFAULT_SETTINGS.timerTheme) as TimerThemeType)
      setRainEnabled(settings.rainEnabled ?? DEFAULT_SETTINGS.rainEnabled)
      setRainVolume(settings.rainVolume ?? DEFAULT_SETTINGS.rainVolume)
      setCafeEnabled(settings.cafeEnabled ?? DEFAULT_SETTINGS.cafeEnabled)
      setCafeVolume(settings.cafeVolume ?? DEFAULT_SETTINGS.cafeVolume)
      setFireEnabled(settings.fireEnabled ?? DEFAULT_SETTINGS.fireEnabled)
      setFireVolume(settings.fireVolume ?? DEFAULT_SETTINGS.fireVolume)
      setLofiEnabled(settings.lofiEnabled ?? DEFAULT_SETTINGS.lofiEnabled)
      setLofiVolume(settings.lofiVolume ?? DEFAULT_SETTINGS.lofiVolume)
    }
  }, [settings])

  const durationSliders = [
    { label: "Work", value: workDuration, setter: setWorkDuration, key: "workDuration", min: 5, max: 60, step: 5 },
    { label: "Short Break", value: shortBreak, setter: setShortBreak, key: "shortBreakDuration", min: 1, max: 15, step: 1 },
    { label: "Long Break", value: longBreak, setter: setLongBreak, key: "longBreakDuration", min: 5, max: 30, step: 5 },
    { label: "Sessions before long break", value: sessionsBeforeLongBreak, setter: setSessionsBeforeLongBreak, key: "sessionsBeforeLongBreak", min: 2, max: 8, step: 1 },
  ]

  const goalSliders = [
    { label: "Daily goal", value: dailyGoal, setter: setDailyGoal, key: "dailyPomodoroGoal", min: 1, max: 20, step: 1 },
    { label: "Weekly goal", value: weeklyGoal, setter: setWeeklyGoal, key: "weeklyPomodoroGoal", min: 7, max: 100, step: 1 },
  ]

  const importFile = (file: File) => {
    if (!file.name.endsWith(".json")) {
      toast.error("Please select a .json file")
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("File is too large (max 10 MB)")
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      const text = reader.result as string
      try {
        const parsed = JSON.parse(text)
        if (!parsed.version || typeof parsed.version !== "number") {
          toast.error("Invalid backup file: missing version field")
          return
        }
        if (!Array.isArray(parsed.tasks)) {
          toast.error("Invalid backup file: missing tasks array")
          return
        }
        importAll.mutate({ data: text })
      } catch {
        toast.error("File is not valid JSON. Make sure you selected a Clovork backup file.")
      }
    }
    reader.onerror = () => toast.error("Failed to read file")
    reader.readAsText(file)
  }

  const [isUploading, setIsUploading] = useState(false)

  const uploadFile = async (file: File) => {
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
      setCustomBackgroundUrl(url)
      setCustomUrlInput(url)
      updateSettings.mutate({ backgroundId: "custom", customBackgroundUrl: url })
      toast.success("Background uploaded")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed")
    } finally {
      setIsUploading(false)
    }
  }

  const guardedSetter = <T,>(setter: (v: T) => void, key: string) => (v: T) => {
    setter(v)
    updateSettings.mutate({ [key]: v })
  }

  const toggleSound = useCallback((key: SoundKey) => {
    const enabledKey = `${key}Enabled` as const
    const setters: Record<string, React.Dispatch<React.SetStateAction<boolean>>> = {
      rainEnabled: setRainEnabled, cafeEnabled: setCafeEnabled, fireEnabled: setFireEnabled, lofiEnabled: setLofiEnabled,
    }
    const getterMap: Record<string, boolean> = { rainEnabled, cafeEnabled, fireEnabled, lofiEnabled }
    const newVal = !getterMap[enabledKey]
    setters[enabledKey](newVal)
    updateSettings.mutate({ [enabledKey]: newVal })
  }, [updateSettings, rainEnabled, cafeEnabled, fireEnabled, lofiEnabled])

  const setSoundVolume = useCallback((key: SoundKey, vol: number) => {
    const volumeKey = `${key}Volume` as const
    const setters: Record<string, React.Dispatch<React.SetStateAction<number>>> = {
      rainVolume: setRainVolume, cafeVolume: setCafeVolume, fireVolume: setFireVolume, lofiVolume: setLofiVolume,
    }
    setters[volumeKey](vol)
    if (debounceTimersRef.current[volumeKey]) clearTimeout(debounceTimersRef.current[volumeKey])
    debounceTimersRef.current[volumeKey] = setTimeout(() => updateSettings.mutate({ [volumeKey]: vol }), 500)
  }, [updateSettings, rainEnabled, rainVolume, cafeEnabled, cafeVolume, fireEnabled, fireVolume, lofiEnabled, lofiVolume])

  return {
    // Timer
    durationSliders,
    goalSliders,
    debouncedUpdate,

    // Appearance
    alarmSound,
    setAlarmSound: (v: AlarmType) => { setAlarmSound(v); updateSettings.mutate({ alarmSound: v }) },
    backgroundId,
    setBackgroundId: guardedSetter(setBackgroundId, "backgroundId"),
    customUrlInput,
    setCustomUrlInput,
    saveCustomBackground: () => {
      if (!customUrlInput.trim()) {
        toast.error("Please enter a URL")
        return
      }
      setCustomBackgroundUrl(customUrlInput)
      updateSettings.mutate(
        { backgroundId: "custom", customBackgroundUrl: customUrlInput },
        { onSuccess: () => toast.success("Background updated") },
      )
    },

    // Data
    exportAll,
    importAll,
    importFile,

    // Upload
    isUploading,
    uploadFile,

    // Timer toggles
    autoStartTimer,
    setAutoStartTimer: guardedSetter(setAutoStartTimer, "autoStartTimer"),
    notificationsEnabled,
    setNotificationsEnabled: (v: boolean) => {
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
            setNotificationsEnabled(true)
            updateSettings.mutate({ notificationsEnabled: true })
          })
          return
        }
      }
      setNotificationsEnabled(v)
      updateSettings.mutate({ notificationsEnabled: v })
    },
    notifyWorkComplete,
    setNotifyWorkComplete: guardedSetter(setNotifyWorkComplete, "notifyWorkComplete"),
    notifyBreakComplete,
    setNotifyBreakComplete: guardedSetter(setNotifyBreakComplete, "notifyBreakComplete"),
    notifyIdleReminder,
    setNotifyIdleReminder: guardedSetter(setNotifyIdleReminder, "notifyIdleReminder"),
    clockFormat,
    setClockFormat: guardedSetter(setClockFormat, "clockFormat"),
    sessionNoteFrequency,
    setSessionNoteFrequency: guardedSetter(setSessionNoteFrequency, "sessionNoteFrequency"),
    mascot,
    setMascot: guardedSetter(setMascot, "mascot"),
    customMascotUrl,
    customMascotUrlInput,
    setCustomMascotUrlInput,
    saveCustomMascotUrl: () => {
      if (!customMascotUrlInput.trim()) {
        toast.error("Please enter a URL")
        return
      }
      setCustomMascotUrl(customMascotUrlInput)
      setMascot("custom")
      updateSettings.mutate(
        { mascot: "custom", customMascotUrl: customMascotUrlInput },
        { onSuccess: () => toast.success("Companion updated") },
      )
    },
    autoBreathingAfterBreak,
    setAutoBreathingAfterBreak: guardedSetter(setAutoBreathingAfterBreak, "autoBreathingAfterBreak"),
    timerTheme,
    setTimerTheme: guardedSetter(setTimerThemeState, "timerTheme"),

    // Sound settings
    rainEnabled, rainVolume, cafeEnabled, cafeVolume,
    fireEnabled, fireVolume, lofiEnabled, lofiVolume,
    toggleSound,
    setSoundVolume,
  }
}
