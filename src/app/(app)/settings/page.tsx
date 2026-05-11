"use client"

import { useState, useRef } from "react"
import { useTheme } from "next-themes"
import { Card, CardContent } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { cn } from "@/lib/utils"
import { type TimerTheme } from "@/lib/themes"
import { ALARM_SOUNDS, playAlarm } from "@/lib/audio"
import { BUILT_IN_BACKGROUNDS } from "@/components/timer/animated-background"
import { Play, Download, Upload } from "lucide-react"
import { useSettings } from "@/hooks/use-settings"

const TIMER_THEMES: { id: TimerTheme; name: string; preview: string }[] = [
  { id: "default", name: "Default", preview: "bg-primary" },
  { id: "seasonal", name: "Seasonal", preview: "bg-gradient-to-r from-pink-400 via-orange-400 to-blue-400" },
  { id: "midnight", name: "Midnight", preview: "bg-violet-500" },
  { id: "sakura", name: "Sakura", preview: "bg-pink-400" },
  { id: "forest", name: "Forest", preview: "bg-green-500" },
  { id: "ocean", name: "Ocean", preview: "bg-blue-400" },
  { id: "sunset", name: "Sunset", preview: "bg-orange-400" },
]

type Tab = "timer" | "appearance" | "data"

export default function SettingsPage() {
  const { theme, setTheme } = useTheme()
  const [tab, setTab] = useState<Tab>("timer")
  const fileInputRef = useRef<HTMLInputElement>(null)
  const s = useSettings()

  return (
    <div className="space-y-4">
      {/* Tab bar */}
      <div className="flex gap-1 bg-muted rounded-lg p-1">
        {(["timer", "appearance", "data"] as const).map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn(
              "flex-1 px-3 py-1.5 rounded-md text-xs font-medium transition-all",
              tab === t ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {/* Timer Tab */}
      {tab === "timer" && (
        <Card>
          <CardContent className="pt-5 space-y-5">
            <div className="space-y-4">
              <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-widest px-1">Durations</h3>
              {s.durationSliders.map(sl => (
                <div key={sl.key} className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <Label>{sl.label}</Label>
                    <span className="font-mono text-sm tabular-nums">{sl.value}</span>
                  </div>
                  <Slider
                    value={[sl.value]}
                    onValueChange={([v]) => { sl.setter(v); s.debouncedUpdate(sl.key, v) }}
                    min={sl.min} max={sl.max} step={sl.step}
                  />
                </div>
              ))}
            </div>

            <Separator />

            <div className="space-y-4">
              <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-widest px-1">Goals</h3>
              {s.goalSliders.map(sl => (
                <div key={sl.key} className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <Label>{sl.label}</Label>
                    <span className="font-mono text-sm tabular-nums">{sl.value}</span>
                  </div>
                  <Slider
                    value={[sl.value]}
                    onValueChange={([v]) => { sl.setter(v); s.debouncedUpdate(sl.key, v) }}
                    min={sl.min} max={sl.max} step={sl.step}
                  />
                </div>
              ))}
            </div>

            <Separator />

            <div className="space-y-3">
              <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-widest px-1">Auto-start</h3>
              <div className="flex items-center justify-between">
                <Label className="text-sm">Auto-start breaks</Label>
                <Switch checked={s.autoStartBreaks} onCheckedChange={s.setAutoStartBreaks} />
              </div>
              <div className="flex items-center justify-between">
                <Label className="text-sm">Auto-start work</Label>
                <Switch checked={s.autoStartWork} onCheckedChange={s.setAutoStartWork} />
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Appearance Tab */}
      {tab === "appearance" && (
        <div className="space-y-4">
          <Card>
            <CardContent className="pt-5 space-y-5">
              <div className="space-y-3">
                <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-widest px-1">Timer Style</h3>
                <div className="grid grid-cols-4 gap-2">
                  {TIMER_THEMES.map(t => (
                    <button
                      key={t.id}
                      onClick={() => { s.setTimerTheme(t.id) }}
                      className={cn(
                        "flex flex-col items-center gap-1.5 p-2.5 rounded-lg border-2 transition-all",
                        s.timerTheme === t.id ? "border-primary" : "border-border hover:border-primary/50"
                      )}
                    >
                      <div className={cn("w-8 h-8 rounded-full", t.preview)} />
                      <span className="text-xs">{t.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <Separator />

              <div className="space-y-3">
                <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-widest px-1">Alert Sound</h3>
                <div className="grid grid-cols-3 gap-2">
                  {ALARM_SOUNDS.map(sound => (
                    <button
                      key={sound.id}
                      onClick={() => { s.setAlarmSound(sound.id); playAlarm(sound.id) }}
                      className={cn(
                        "flex items-center justify-center gap-1.5 p-2.5 rounded-lg border-2 transition-all text-xs",
                        s.alarmSound === sound.id ? "border-primary" : "border-border hover:border-primary/50"
                      )}
                    >
                      <Play className="h-3 w-3" />
                      {sound.name}
                    </button>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-5 space-y-4">
              <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-widest px-1">Background</h3>
              <div className="grid grid-cols-3 gap-2">
                {BUILT_IN_BACKGROUNDS.map(bg => (
                  <button
                    key={bg.id}
                    onClick={() => s.setBackgroundId(bg.id)}
                    className={cn(
                      "relative flex flex-col items-center gap-1 p-2 rounded-lg border-2 transition-all overflow-hidden",
                      s.backgroundId === bg.id ? "border-primary" : "border-border hover:border-primary/50"
                    )}
                  >
                    {bg.id === "none" ? (
                      <div className="w-full aspect-video rounded bg-muted flex items-center justify-center text-xs text-muted-foreground">Off</div>
                    ) : (
                      <div className="w-full aspect-video rounded bg-cover bg-center" style={{ backgroundImage: `url(${bg.thumbnail})` }} />
                    )}
                    <span className="text-xs truncate w-full text-center">{bg.name}</span>
                  </button>
                ))}
                {/* Custom / Upload option */}
                <button
                  onClick={() => s.setBackgroundId("custom")}
                  className={cn(
                    "relative flex flex-col items-center gap-1 p-2 rounded-lg border-2 transition-all overflow-hidden",
                    s.backgroundId === "custom" ? "border-primary" : "border-border hover:border-primary/50"
                  )}
                >
                  <div className="w-full aspect-video rounded bg-muted flex items-center justify-center text-xs text-muted-foreground">
                    {s.isUploading ? "Uploading..." : "Custom"}
                  </div>
                  <span className="text-xs truncate w-full text-center">Custom</span>
                </button>
              </div>
              {s.backgroundId === "custom" && (
                <>
                  <Separator />
                  <div className="space-y-3">
                    <div className="space-y-2">
                      <Label className="text-xs">Upload Image or Video</Label>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*,video/mp4,video/webm"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0]
                          if (file) s.uploadFile(file)
                          e.target.value = ""
                        }}
                      />
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-xs h-8 gap-1.5 w-full"
                        disabled={s.isUploading}
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <Upload className="h-3.5 w-3.5" />
                        {s.isUploading ? "Uploading..." : "Choose File"}
                      </Button>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs">Or paste URL</Label>
                      <div className="flex gap-2">
                        <input
                          type="url"
                          value={s.customUrlInput}
                          onChange={e => s.setCustomUrlInput(e.target.value)}
                          placeholder="https://..."
                          className="flex-1 px-2 py-1.5 rounded-lg border bg-background text-xs"
                        />
                        <Button size="sm" className="text-xs h-8" onClick={s.saveCustomBackground}>Save</Button>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">Theme</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Also available in the top-right corner</p>
                </div>
                <div className="flex gap-1">
                  {(["light", "dark", "system"] as const).map(t => (
                    <Button key={t} variant={theme === t ? "default" : "outline"} size="sm" className="text-xs h-8 px-3" onClick={() => setTheme(t)}>
                      {t.charAt(0).toUpperCase() + t.slice(1)}
                    </Button>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Data Tab */}
      {tab === "data" && (
        <Card>
          <CardContent className="pt-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Export Backup</p>
                <p className="text-xs text-muted-foreground mt-0.5">Download all your data as JSON</p>
              </div>
              <Button variant="outline" size="sm" className="text-xs h-8 gap-1.5" onClick={() => s.exportAll.mutate()} disabled={s.exportAll.isPending}>
                <Download className="h-3.5 w-3.5" />
                {s.exportAll.isPending ? "Exporting..." : "Export"}
              </Button>
            </div>

            <Separator />

            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Restore Backup</p>
                <p className="text-xs text-muted-foreground mt-0.5">Import from a previously exported file</p>
              </div>
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (!file) return
                    s.importFile(file)
                    e.target.value = ""
                  }}
                />
                <Button variant="outline" size="sm" className="text-xs h-8 gap-1.5" onClick={() => fileInputRef.current?.click()} disabled={s.importAll.isPending}>
                  <Upload className="h-3.5 w-3.5" />
                  {s.importAll.isPending ? "Restoring..." : "Restore"}
                </Button>
              </>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
