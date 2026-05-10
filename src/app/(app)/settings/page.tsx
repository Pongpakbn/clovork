"use client"

import { useEffect, useState, useRef, useCallback } from "react"
import { useTheme } from "next-themes"
import { trpc } from "@/lib/trpc"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { Button } from "@/components/ui/button"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { timerThemes, getSeasonalTheme, type TimerTheme } from "@/lib/themes"
import { ALARM_SOUNDS, playAlarm, type AlarmType } from "@/lib/audio"
import { BUILT_IN_BACKGROUNDS } from "@/components/timer/animated-background"
import { Play, Download, Upload } from "lucide-react"

const TIMER_THEMES: { id: TimerTheme; name: string; preview: string }[] = [
  { id: "default", name: "Default", preview: "bg-primary" },
  { id: "seasonal", name: "Seasonal", preview: "bg-gradient-to-r from-pink-400 via-orange-400 to-blue-400" },
  { id: "midnight", name: "Midnight", preview: "bg-violet-500" },
  { id: "sakura", name: "Sakura", preview: "bg-pink-400" },
  { id: "forest", name: "Forest", preview: "bg-green-500" },
  { id: "ocean", name: "Ocean", preview: "bg-blue-400" },
  { id: "sunset", name: "Sunset", preview: "bg-orange-400" },
]

export default function SettingsPage() {
  const { theme, setTheme } = useTheme()

  const { data: settings, refetch } = trpc.settings.get.useQuery(undefined, {
    staleTime: 60_000,
  })
  const utils = trpc.useUtils()
  const updateSettings = trpc.settings.update.useMutation({
    onSuccess: () => utils.settings.get.invalidate(),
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

  const fileInputRef = useRef<HTMLInputElement>(null)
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

  return (
    <div className="space-y-5">
      {/* Timer Durations */}
      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-sm">Timer</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {[
            { label: "Work", value: workDuration, setter: setWorkDuration, key: "workDuration", min: 5, max: 60, step: 5 },
            { label: "Short Break", value: shortBreak, setter: setShortBreak, key: "shortBreakDuration", min: 1, max: 15, step: 1 },
            { label: "Long Break", value: longBreak, setter: setLongBreak, key: "longBreakDuration", min: 5, max: 30, step: 5 },
            { label: "Sessions before long break", value: sessionsBeforeLongBreak, setter: setSessionsBeforeLongBreak, key: "sessionsBeforeLongBreak", min: 2, max: 8, step: 1 },
            { label: "Daily goal", value: dailyGoal, setter: setDailyGoal, key: "dailyPomodoroGoal", min: 1, max: 20, step: 1 },
            { label: "Weekly goal", value: weeklyGoal, setter: setWeeklyGoal, key: "weeklyPomodoroGoal", min: 7, max: 100, step: 1 },
          ].map(s => (
            <div key={s.key} className="space-y-2">
              <div className="flex justify-between text-sm">
                <Label>{s.label}</Label>
                <span className="font-mono text-xs">{s.value}</span>
              </div>
              <Slider
                value={[s.value]}
                onValueChange={([v]) => { s.setter(v); debouncedUpdate(s.key, v) }}
                min={s.min} max={s.max} step={s.step}
              />
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Auto-start */}
      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-sm">Auto Start</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between">
            <Label className="text-sm">Auto-start breaks</Label>
            <Switch checked={autoStartBreaks} onCheckedChange={v => { setAutoStartBreaks(v); updateSettings.mutate({ autoStartBreaks: v }) }} />
          </div>
          <div className="flex items-center justify-between">
            <Label className="text-sm">Auto-start work</Label>
            <Switch checked={autoStartWork} onCheckedChange={v => { setAutoStartWork(v); updateSettings.mutate({ autoStartWork: v }) }} />
          </div>
        </CardContent>
      </Card>

      {/* Timer Theme */}
      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-sm">Timer Style</CardTitle></CardHeader>
        <CardContent>
          <div className="grid grid-cols-4 gap-2">
            {TIMER_THEMES.map(t => (
              <button
                key={t.id}
                onClick={() => { setTimerTheme(t.id); updateSettings.mutate({ timerTheme: t.id }) }}
                className={cn("flex flex-col items-center gap-1.5 p-2 rounded-lg border-2 transition-all", timerTheme === t.id ? "border-primary" : "border-border hover:border-primary/50")}
              >
                <div className={cn("w-6 h-6 rounded-full", t.preview)} />
                <span className="text-[10px]">{t.name}</span>
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Sound */}
      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-sm">Alert Sound</CardTitle></CardHeader>
        <CardContent>
          <div className="grid grid-cols-4 gap-2">
            {ALARM_SOUNDS.map(s => (
              <button
                key={s.id}
                onClick={() => { setAlarmSound(s.id); updateSettings.mutate({ alarmSound: s.id }); playAlarm(s.id) }}
                className={cn("flex items-center justify-center gap-1 p-2 rounded-lg border-2 transition-all text-xs", alarmSound === s.id ? "border-primary" : "border-border")}
              >
                <Play className="h-3 w-3" />
                {s.name}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Background */}
      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-sm">Background</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-4 gap-2">
            {BUILT_IN_BACKGROUNDS.map(bg => (
              <button
                key={bg.id}
                onClick={() => { setBackgroundId(bg.id); updateSettings.mutate({ backgroundId: bg.id }) }}
                className={cn("relative flex flex-col items-center gap-1 p-1.5 rounded-lg border-2 transition-all overflow-hidden", backgroundId === bg.id ? "border-primary" : "border-border")}
              >
                {bg.id === "none" ? (
                  <div className="w-full aspect-video rounded bg-muted flex items-center justify-center text-[9px] text-muted-foreground">Off</div>
                ) : (
                  <div className="w-full aspect-video rounded bg-cover bg-center" style={{ backgroundImage: `url(${bg.thumbnail})` }} />
                )}
                <span className="text-[9px] truncate w-full text-center">{bg.name}</span>
              </button>
            ))}
          </div>
          {/* Custom URL */}
          {backgroundId === "custom" && (
            <div className="space-y-2 pt-2 border-t">
              <Label className="text-xs">Image URL</Label>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={customUrlInput}
                  onChange={e => setCustomUrlInput(e.target.value)}
                  placeholder="https://..."
                  className="flex-1 px-2 py-1.5 rounded-lg border bg-background text-xs"
                />
                <Button size="sm" className="text-xs h-8" onClick={() => { setCustomBackgroundUrl(customUrlInput); updateSettings.mutate({ backgroundId: "custom", customBackgroundUrl: customUrlInput }) }}>Save</Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Appearance */}
      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-sm">Appearance</CardTitle></CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <Label className="text-sm">Theme</Label>
            <div className="flex gap-1">
              {(["light", "dark", "system"] as const).map(t => (
                <Button key={t} variant={theme === t ? "default" : "outline"} size="sm" className="text-xs h-7" onClick={() => setTheme(t)}>
                  {t.charAt(0).toUpperCase() + t.slice(1)}
                </Button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Data */}
      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-sm">Data</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between">
            <Label className="text-sm">Export backup</Label>
            <Button variant="outline" size="sm" className="text-xs h-7 gap-1" onClick={() => exportAll.mutate()} disabled={exportAll.isPending}>
              <Download className="h-3 w-3" />
              {exportAll.isPending ? "..." : "Export"}
            </Button>
          </div>
          <div className="flex items-center justify-between">
            <Label className="text-sm">Restore backup</Label>
            <>
              <input ref={fileInputRef} type="file" accept=".json" className="hidden" onChange={(e) => {
                const file = e.target.files?.[0]
                if (!file) return
                const reader = new FileReader()
                reader.onload = () => importAll.mutate({ data: reader.result as string })
                reader.readAsText(file)
                e.target.value = ""
              }} />
              <Button variant="outline" size="sm" className="text-xs h-7 gap-1" onClick={() => fileInputRef.current?.click()} disabled={importAll.isPending}>
                <Upload className="h-3 w-3" />
                {importAll.isPending ? "..." : "Restore"}
              </Button>
            </>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
