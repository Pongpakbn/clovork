"use client"

import { useEffect, useState } from "react"
import { useTheme } from "next-themes"
import { trpc } from "@/lib/trpc"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { Button } from "@/components/ui/button"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { timerThemes, type TimerTheme } from "@/lib/themes"

const TIMER_THEMES: { id: TimerTheme; name: string; preview: string }[] = [
  { id: "default", name: "Default", preview: "bg-primary" },
  { id: "midnight", name: "Midnight", preview: "bg-violet-500" },
  { id: "sakura", name: "Sakura", preview: "bg-pink-400" },
  { id: "forest", name: "Forest", preview: "bg-green-500" },
  { id: "ocean", name: "Ocean", preview: "bg-blue-400" },
  { id: "sunset", name: "Sunset", preview: "bg-orange-400" },
]

export default function SettingsPage() {
  const { theme, setTheme } = useTheme()

  const { data: settings, refetch } = trpc.settings.get.useQuery(undefined, {
    staleTime: Infinity,
  })
  const updateSettings = trpc.settings.update.useMutation({
    onError: () => {
      toast.error("Failed to save settings")
    },
  })

  const [workDuration, setWorkDuration] = useState(25)
  const [shortBreak, setShortBreak] = useState(5)
  const [longBreak, setLongBreak] = useState(15)
  const [sessionsBeforeLongBreak, setSessionsBeforeLongBreak] = useState(4)
  const [autoStartBreaks, setAutoStartBreaks] = useState(false)
  const [autoStartWork, setAutoStartWork] = useState(false)
  const [timerTheme, setTimerTheme] = useState<TimerTheme>("default")
  const [dailyGoal, setDailyGoal] = useState(8)

  useEffect(() => {
    if (settings) {
      setWorkDuration(settings.workDuration ?? 25)
      setShortBreak(settings.shortBreakDuration ?? 5)
      setLongBreak(settings.longBreakDuration ?? 15)
      setSessionsBeforeLongBreak(settings.sessionsBeforeLongBreak ?? 4)
      setAutoStartBreaks(settings.autoStartBreaks ?? false)
      setAutoStartWork(settings.autoStartWork ?? false)
      setTimerTheme((settings.timerTheme ?? "default") as TimerTheme)
      setDailyGoal(settings.dailyPomodoroGoal ?? 8)
    }
  }, [settings])

  const handleSave = () => {
    updateSettings.mutate({
      workDuration,
      shortBreakDuration: shortBreak,
      longBreakDuration: longBreak,
      sessionsBeforeLongBreak,
      autoStartBreaks,
      autoStartWork,
    })
  }

  return (
    <div className="p-6 max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Customize your Pomodoro experience
        </p>
      </div>

      {/* Timer Settings */}
      <Card>
        <CardHeader>
          <CardTitle>Timer Durations</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label>Work Duration</Label>
              <span className="font-mono font-medium">{workDuration} min</span>
            </div>
            <Slider
              value={[workDuration]}
              onValueChange={([v]) => {
                setWorkDuration(v)
                updateSettings.mutate({ workDuration: v })
              }}
              min={5}
              max={60}
              step={5}
            />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label>Short Break</Label>
              <span className="font-mono font-medium">{shortBreak} min</span>
            </div>
            <Slider
              value={[shortBreak]}
              onValueChange={([v]) => {
                setShortBreak(v)
                updateSettings.mutate({ shortBreakDuration: v })
              }}
              min={1}
              max={15}
              step={1}
            />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label>Long Break</Label>
              <span className="font-mono font-medium">{longBreak} min</span>
            </div>
            <Slider
              value={[longBreak]}
              onValueChange={([v]) => {
                setLongBreak(v)
                updateSettings.mutate({ longBreakDuration: v })
              }}
              min={5}
              max={30}
              step={5}
            />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label>Sessions Before Long Break</Label>
              <span className="font-mono font-medium">{sessionsBeforeLongBreak}</span>
            </div>
            <Slider
              value={[sessionsBeforeLongBreak]}
              onValueChange={([v]) => {
                setSessionsBeforeLongBreak(v)
                updateSettings.mutate({ sessionsBeforeLongBreak: v })
              }}
              min={2}
              max={8}
              step={1}
            />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label>Daily Pomodoro Goal</Label>
              <span className="font-mono font-medium">{dailyGoal} / day</span>
            </div>
            <Slider
              value={[dailyGoal]}
              onValueChange={([v]) => {
                setDailyGoal(v)
                updateSettings.mutate({ dailyPomodoroGoal: v })
              }}
              min={1}
              max={20}
              step={1}
            />
          </div>
        </CardContent>
      </Card>

      {/* Auto-start Settings */}
      <Card>
        <CardHeader>
          <CardTitle>Auto Start</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <Label>Auto-start Breaks</Label>
              <p className="text-xs text-muted-foreground">
                Automatically start break after work session ends
              </p>
            </div>
            <Switch
              checked={autoStartBreaks}
              onCheckedChange={v => {
                setAutoStartBreaks(v)
                updateSettings.mutate({ autoStartBreaks: v })
              }}
            />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <Label>Auto-start Work</Label>
              <p className="text-xs text-muted-foreground">
                Automatically start work session after break ends
              </p>
            </div>
            <Switch
              checked={autoStartWork}
              onCheckedChange={v => {
                setAutoStartWork(v)
                updateSettings.mutate({ autoStartWork: v })
              }}
            />
          </div>
        </CardContent>
      </Card>

      {/* Timer Theme */}
      <Card>
        <CardHeader>
          <CardTitle>Timer Theme</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-3">
            {TIMER_THEMES.map(t => {
              const themeColors = timerThemes[t.id]
              return (
                <button
                  key={t.id}
                  onClick={() => {
                    setTimerTheme(t.id)
                    updateSettings.mutate({ timerTheme: t.id })
                  }}
                  className={cn(
                    "flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all",
                    timerTheme === t.id
                      ? "border-primary bg-primary/5"
                      : "border-border hover:border-primary/50"
                  )}
                >
                  <div
                    className={cn("w-10 h-10 rounded-full", t.preview)}
                  />
                  <span className="text-xs font-medium">{t.name}</span>
                </button>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* App Theme */}
      <Card>
        <CardHeader>
          <CardTitle>Appearance</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div>
              <Label>Theme</Label>
              <p className="text-xs text-muted-foreground">
                Current: {theme === "dark" ? "Dark" : theme === "light" ? "Light" : "System"}
              </p>
            </div>
            <div className="flex gap-2">
              {(["light", "dark", "system"] as const).map(t => (
                <Button
                  key={t}
                  variant={theme === t ? "default" : "outline"}
                  size="sm"
                  onClick={() => {
                    setTheme(t)
                    updateSettings.mutate({ theme: t })
                  }}
                >
                  {t.charAt(0).toUpperCase() + t.slice(1)}
                </Button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
