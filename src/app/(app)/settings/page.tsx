"use client"

import { useState, useRef } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { cn } from "@/lib/utils"
import { ALARM_SOUNDS, playAlarm } from "@/lib/audio"
import Image from "next/image"
import { TIMER_THEMES, type TimerThemeType } from "@/lib/themes"
import { BUILT_IN_BACKGROUNDS } from "@/components/timer/animated-background"
import { MASCOT_OPTIONS } from "@/lib/mascots"
import { Play, Download, Upload, LogOut } from "lucide-react"
import { useSettings } from "@/hooks/use-settings"
import { useAuth } from "@/components/providers"
import { Switch } from "@/components/ui/switch"

type Tab = "timer" | "appearance" | "data"

export default function SettingsPage() {
  const [tab, setTab] = useState<Tab>("timer")
  const fileInputRef = useRef<HTMLInputElement>(null)
  const { logout } = useAuth()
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
            <div className="space-y-3">
              <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-widest px-1">Preset</h3>
              <div className="grid grid-cols-3 gap-2">
                {([
                  { label: "Classic", desc: "25/5/15", work: 25, short: 5, long: 15, sessions: 4 },
                  { label: "Sprint", desc: "15/3/10", work: 15, short: 3, long: 10, sessions: 3 },
                  { label: "Deep Work", desc: "50/10/20", work: 50, short: 10, long: 20, sessions: 2 },
                ] as const).map(p => {
                  const isActive = s.durationSliders[0].value === p.work && s.durationSliders[1].value === p.short && s.durationSliders[2].value === p.long
                  return (
                    <button
                      key={p.label}
                      onClick={() => {
                        s.durationSliders.forEach(sl => {
                          const map: Record<string, number> = { workDuration: p.work, shortBreakDuration: p.short, longBreakDuration: p.long, sessionsBeforeLongBreak: p.sessions }
                          const v = map[sl.key]
                          if (v != null) { sl.setter(v); s.debouncedUpdate(sl.key, v) }
                        })
                      }}
                      className={cn(
                        "flex flex-col items-center gap-0.5 p-2.5 rounded-lg border-2 transition-all text-xs",
                        isActive ? "border-primary" : "border-border hover:border-primary/50"
                      )}
                    >
                      <span className="font-medium">{p.label}</span>
                      <span className="text-muted-foreground">{p.desc}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            <Separator />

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

            <div className="space-y-4">
              <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-widest px-1">Options</h3>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label className="text-sm">Auto-start next session</Label>
                  <Switch checked={s.autoStartTimer} onCheckedChange={s.setAutoStartTimer} />
                </div>
                <div className="flex items-center justify-between">
                  <Label className="text-sm">Breathing after break</Label>
                  <Switch checked={s.autoBreathingAfterBreak} onCheckedChange={s.setAutoBreathingAfterBreak} />
                </div>
                <div className="flex items-center justify-between">
                  <Label className="text-sm">Browser Notifications</Label>
                  <Switch checked={s.notificationsEnabled} onCheckedChange={s.setNotificationsEnabled} />
                </div>
                {s.notificationsEnabled && (
                  <div className="pl-4 space-y-3 border-l-2 border-primary/20">
                    <div className="flex items-center justify-between">
                      <Label className="text-sm text-muted-foreground">Work complete</Label>
                      <Switch checked={s.notifyWorkComplete} onCheckedChange={s.setNotifyWorkComplete} />
                    </div>
                    <div className="flex items-center justify-between">
                      <Label className="text-sm text-muted-foreground">Break complete</Label>
                      <Switch checked={s.notifyBreakComplete} onCheckedChange={s.setNotifyBreakComplete} />
                    </div>
                    <div className="flex items-center justify-between">
                      <Label className="text-sm text-muted-foreground">Idle reminder</Label>
                      <Switch checked={s.notifyIdleReminder} onCheckedChange={s.setNotifyIdleReminder} />
                    </div>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <Label className="text-sm">Session Feedback</Label>
                  <div className="grid grid-cols-3 gap-1 bg-muted rounded-md p-0.5">
                    {(["off", "occasionally", "always"] as const).map(opt => (
                      <button
                        key={opt}
                        onClick={() => s.setSessionNoteFrequency(opt)}
                        className={cn(
                          "px-2 py-1 rounded text-xs font-medium transition-all whitespace-nowrap",
                          s.sessionNoteFrequency === opt ? "bg-background shadow-sm" : "text-muted-foreground"
                        )}
                      >
                        {opt === "off" ? "Off" : opt === "occasionally" ? "Sometimes" : "Always"}
                      </button>
                    ))}
                  </div>
                </div>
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
            <CardContent className="pt-5 space-y-3">
              <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-widest px-1">Timer Theme</h3>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {(Object.entries(TIMER_THEMES) as [TimerThemeType, typeof TIMER_THEMES[TimerThemeType]][]).map(([id, theme]) => (
                  <button
                    key={id}
                    onClick={() => s.setTimerTheme(id)}
                    className={cn(
                      "flex flex-col items-center gap-1 p-2.5 rounded-lg border-2 transition-all text-xs",
                      s.timerTheme === id ? "border-primary" : "border-border hover:border-primary/50"
                    )}
                  >
                    <span
                      className="w-8 h-8 rounded-full"
                      style={{ backgroundColor: theme.digitBg, border: `2px solid ${theme.digitColor}` }}
                    />
                    <span className="font-medium">{theme.name}</span>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-5 space-y-4">
              <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-widest px-1">Clock</h3>
              <div className="flex items-center justify-between">
                <Label className="text-sm">Clock Format</Label>
                <div className="grid grid-cols-2 gap-1 bg-muted rounded-md p-0.5">
                  <button
                    onClick={() => s.setClockFormat("12h")}
                    className={cn("px-3 py-1 rounded text-xs font-medium transition-all", s.clockFormat === "12h" ? "bg-background shadow-sm" : "text-muted-foreground")}
                  >12h</button>
                  <button
                    onClick={() => s.setClockFormat("24h")}
                    className={cn("px-3 py-1 rounded text-xs font-medium transition-all", s.clockFormat === "24h" ? "bg-background shadow-sm" : "text-muted-foreground")}
                  >24h</button>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-5 space-y-3">
              <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-widest px-1">Companion</h3>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {MASCOT_OPTIONS.filter(m => m.id !== "custom").map(m => (
                  <button
                    key={m.id}
                    onClick={() => s.setMascot(m.id)}
                    className={cn(
                      "flex flex-col items-center gap-1 p-2 rounded-lg border-2 transition-all",
                      s.mascot === m.id ? "border-primary" : "border-border hover:border-primary/50"
                    )}
                  >
                    <Image src={m.src} alt={m.name} width={40} height={40} className="object-contain" unoptimized />
                    <span className="text-xs truncate w-full text-center">{m.name}</span>
                  </button>
                ))}
                <button
                  onClick={() => s.setMascot("custom")}
                  className={cn(
                    "flex flex-col items-center gap-1 p-2 rounded-lg border-2 transition-all",
                    s.mascot === "custom" ? "border-primary" : "border-border hover:border-primary/50"
                  )}
                >
                  {s.customMascotUrl ? (
                    <Image src={s.customMascotUrl} alt="Custom" width={40} height={40} className="object-contain" unoptimized />
                  ) : (
                    <div className="w-10 h-10 rounded bg-muted flex items-center justify-center text-xs text-muted-foreground">Link</div>
                  )}
                  <span className="text-xs truncate w-full text-center">Custom</span>
                </button>
              </div>
              {s.mascot === "custom" && (
                <>
                  <Separator />
                  <div className="space-y-2">
                    <Label className="text-xs">Paste image or GIF URL</Label>
                    <div className="flex gap-2">
                      <input
                        type="url"
                        value={s.customMascotUrlInput}
                        onChange={e => s.setCustomMascotUrlInput(e.target.value)}
                        placeholder="https://..."
                        className="flex-1 px-2 py-1.5 rounded-lg border bg-background text-xs"
                      />
                      <Button size="sm" className="text-xs h-8" onClick={s.saveCustomMascotUrl}>Save</Button>
                    </div>
                  </div>
                </>
              )}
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

      <Button
        variant="ghost"
        className="w-full text-muted-foreground hover:text-destructive gap-2"
        onClick={logout}
      >
        <LogOut className="h-4 w-4" />
        Sign Out
      </Button>
    </div>
  )
}
