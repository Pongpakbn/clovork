import { useEffect, useState, useRef, useCallback } from "react"
import { trpc } from "@/lib/trpc"
import { toast } from "sonner"
import type { TimerTheme } from "@/lib/themes"
import type { AlarmType } from "@/lib/audio"

export function useSettings() {
  const { data: settings, refetch } = trpc.settings.get.useQuery(undefined, {
    staleTime: 60_000,
  })
  const utils = trpc.useUtils()
  const updateSettings = trpc.settings.update.useMutation({
    onSuccess: (data) => {
      if (data?.[0]) {
        utils.settings.get.setData(undefined, data[0])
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
      toast.success("Backup exported")
    },
    onError: () => toast.error("Export failed"),
  })

  const importAll = trpc.data.importAll.useMutation({
    onSuccess: (res) => {
      toast.success(`Restored ${res.imported.tasks} tasks and ${res.imported.sessions} sessions`)
      refetch()
    },
    onError: () => toast.error("Import failed"),
  })

  const debounceTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({})

  const debouncedUpdate = useCallback((key: string, value: unknown) => {
    if (debounceTimersRef.current[key]) clearTimeout(debounceTimersRef.current[key])
    debounceTimersRef.current[key] = setTimeout(() => updateSettings.mutate({ [key]: value }), 500)
  }, [])

  const [workDuration, setWorkDuration] = useState(25)
  const [shortBreak, setShortBreak] = useState(5)
  const [longBreak, setLongBreak] = useState(15)
  const [sessionsBeforeLongBreak, setSessionsBeforeLongBreak] = useState(4)
  const [autoStartBreaks, setAutoStartBreaks] = useState(false)
  const [autoStartWork, setAutoStartWork] = useState(false)
  const [timerTheme, setTimerTheme] = useState<TimerTheme>("default")
  const [dailyGoal, setDailyGoal] = useState(8)
  const [weeklyGoal, setWeeklyGoal] = useState(40)
  const [alarmSound, setAlarmSound] = useState<AlarmType>("chime")
  const [backgroundId, setBackgroundId] = useState("cozy-room")
  const [customBackgroundUrl, setCustomBackgroundUrl] = useState("")
  const [customUrlInput, setCustomUrlInput] = useState("")
  const settingsSyncedRef = useRef(false)

  useEffect(() => {
    if (settings && !settingsSyncedRef.current) {
      settingsSyncedRef.current = true
      setWorkDuration(settings.workDuration ?? 25)
      setShortBreak(settings.shortBreakDuration ?? 5)
      setLongBreak(settings.longBreakDuration ?? 15)
      setSessionsBeforeLongBreak(settings.sessionsBeforeLongBreak ?? 4)
      setAutoStartBreaks(settings.autoStartBreaks ?? false)
      setAutoStartWork(settings.autoStartWork ?? false)
      setTimerTheme((settings.timerTheme ?? "default") as TimerTheme)
      setDailyGoal(settings.dailyPomodoroGoal ?? 8)
      setWeeklyGoal(settings.weeklyPomodoroGoal ?? 40)
      setAlarmSound((settings.alarmSound ?? "chime") as AlarmType)
      setBackgroundId(settings.backgroundId ?? "cozy-room")
      setCustomBackgroundUrl(settings.customBackgroundUrl ?? "")
      setCustomUrlInput(settings.customBackgroundUrl ?? "")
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
    const reader = new FileReader()
    reader.onload = () => importAll.mutate({ data: reader.result as string })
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
    autoStartBreaks,
    autoStartWork,
    setAutoStartBreaks: (v: boolean) => { setAutoStartBreaks(v); updateSettings.mutate({ autoStartBreaks: v }) },
    setAutoStartWork: (v: boolean) => { setAutoStartWork(v); updateSettings.mutate({ autoStartWork: v }) },
    debouncedUpdate,

    // Appearance
    timerTheme,
    setTimerTheme: (v: TimerTheme) => { setTimerTheme(v); updateSettings.mutate({ timerTheme: v }) },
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
  }
}
