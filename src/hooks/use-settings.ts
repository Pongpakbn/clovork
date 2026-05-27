import { useEffect, useState, useRef, useCallback } from "react"
import { trpc } from "@/lib/trpc"
import { toast } from "sonner"
import type { AlarmType } from "@/lib/audio"
import type { MascotType } from "@/lib/mascots"
import type { TimerThemeType } from "@/lib/themes"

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

  const [workDuration, setWorkDuration] = useState(25)
  const [shortBreak, setShortBreak] = useState(5)
  const [longBreak, setLongBreak] = useState(15)
  const [sessionsBeforeLongBreak, setSessionsBeforeLongBreak] = useState(4)
  const [dailyGoal, setDailyGoal] = useState(8)
  const [weeklyGoal, setWeeklyGoal] = useState(40)
  const [alarmSound, setAlarmSound] = useState<AlarmType>("chime")
  const [backgroundId, setBackgroundId] = useState("none")
  const [customBackgroundUrl, setCustomBackgroundUrl] = useState("")
  const [customUrlInput, setCustomUrlInput] = useState("")
  const [autoStartTimer, setAutoStartTimer] = useState(false)
  const [notificationsEnabled, setNotificationsEnabled] = useState(true)
  const [notifyWorkComplete, setNotifyWorkComplete] = useState(true)
  const [notifyBreakComplete, setNotifyBreakComplete] = useState(true)
  const [notifyIdleReminder, setNotifyIdleReminder] = useState(true)
  const [clockFormat, setClockFormat] = useState<"12h" | "24h">("24h")
  const [sessionNoteFrequency, setSessionNoteFrequency] = useState<"off" | "occasionally" | "always">("occasionally")
  const [mascot, setMascot] = useState<MascotType>("mario_yoshi")
  const [customMascotUrl, setCustomMascotUrl] = useState("")
  const [customMascotUrlInput, setCustomMascotUrlInput] = useState("")
  const [autoBreathingAfterBreak, setAutoBreathingAfterBreak] = useState(false)
  const [timerTheme, setTimerThemeState] = useState<TimerThemeType>("default")
  const settingsSyncedRef = useRef(false)

  useEffect(() => {
    if (settings && !settingsSyncedRef.current) {
      settingsSyncedRef.current = true
      setWorkDuration(settings.workDuration ?? 25)
      setShortBreak(settings.shortBreakDuration ?? 5)
      setLongBreak(settings.longBreakDuration ?? 15)
      setSessionsBeforeLongBreak(settings.sessionsBeforeLongBreak ?? 4)
      setDailyGoal(settings.dailyPomodoroGoal ?? 8)
      setWeeklyGoal(settings.weeklyPomodoroGoal ?? 40)
      setAlarmSound((settings.alarmSound ?? "chime") as AlarmType)
      setBackgroundId(settings.backgroundId ?? "none")
      setCustomBackgroundUrl(settings.customBackgroundUrl ?? "")
      setCustomUrlInput(settings.customBackgroundUrl ?? "")
      setAutoStartTimer(settings.autoStartTimer ?? false)
      setNotificationsEnabled(settings.notificationsEnabled ?? true)
      setNotifyWorkComplete(settings.notifyWorkComplete ?? true)
      setNotifyBreakComplete(settings.notifyBreakComplete ?? true)
      setNotifyIdleReminder(settings.notifyIdleReminder ?? true)
      setClockFormat((settings.clockFormat ?? "24h") as "12h" | "24h")
      setSessionNoteFrequency((settings.sessionNoteFrequency ?? "occasionally") as "off" | "occasionally" | "always")
      setMascot((settings.mascot ?? "mario_yoshi") as MascotType)
      setCustomMascotUrl(settings.customMascotUrl ?? "")
      setCustomMascotUrlInput(settings.customMascotUrl ?? "")
      setAutoBreathingAfterBreak(settings.autoBreathingAfterBreak ?? false)
      setTimerThemeState((settings.timerTheme ?? "default") as TimerThemeType)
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

  return {
    // Timer
    durationSliders,
    goalSliders,
    debouncedUpdate,

    // Appearance
    alarmSound,
    setAlarmSound: (v: AlarmType) => { setAlarmSound(v); updateSettings.mutate({ alarmSound: v }) },
    backgroundId,
    setBackgroundId: (v: string) => { setBackgroundId(v); updateSettings.mutate({ backgroundId: v }) },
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
    setAutoStartTimer: (v: boolean) => { setAutoStartTimer(v); updateSettings.mutate({ autoStartTimer: v }) },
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
    setNotifyWorkComplete: (v: boolean) => { setNotifyWorkComplete(v); updateSettings.mutate({ notifyWorkComplete: v }) },
    notifyBreakComplete,
    setNotifyBreakComplete: (v: boolean) => { setNotifyBreakComplete(v); updateSettings.mutate({ notifyBreakComplete: v }) },
    notifyIdleReminder,
    setNotifyIdleReminder: (v: boolean) => { setNotifyIdleReminder(v); updateSettings.mutate({ notifyIdleReminder: v }) },
    clockFormat,
    setClockFormat: (v: "12h" | "24h") => { setClockFormat(v); updateSettings.mutate({ clockFormat: v }) },
    sessionNoteFrequency,
    setSessionNoteFrequency: (v: "off" | "occasionally" | "always") => { setSessionNoteFrequency(v); updateSettings.mutate({ sessionNoteFrequency: v }) },
    mascot,
    setMascot: (v: MascotType) => { setMascot(v); updateSettings.mutate({ mascot: v }) },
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
    setAutoBreathingAfterBreak: (v: boolean) => { setAutoBreathingAfterBreak(v); updateSettings.mutate({ autoBreathingAfterBreak: v }) },
    timerTheme,
    setTimerTheme: (v: TimerThemeType) => { setTimerThemeState(v); updateSettings.mutate({ timerTheme: v }) },
  }
}
