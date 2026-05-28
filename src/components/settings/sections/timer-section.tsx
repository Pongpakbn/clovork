"use client"

import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { cn } from "@/lib/utils"
import { useSettings } from "@/hooks/use-settings"

export function TimerSection() {
  const s = useSettings()

  return (
    <div className="space-y-8 pb-8">
      <div className="space-y-3">
        <h3 className="text-[11px] font-semibold text-muted-foreground/50 uppercase tracking-widest">Preset</h3>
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
                  "flex flex-col items-center gap-1 p-3 rounded-xl border transition-all text-xs",
                  isActive ? "border-foreground/20 bg-foreground/5" : "border-border/50 hover:border-foreground/10"
                )}
              >
                <span className="font-medium">{p.label}</span>
                <span className="text-muted-foreground/60">{p.desc}</span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="space-y-4">
        <h3 className="text-[11px] font-semibold text-muted-foreground/50 uppercase tracking-widest">Durations</h3>
        {s.durationSliders.map(sl => (
          <div key={sl.key} className="space-y-2">
            <div className="flex justify-between text-sm">
              <Label className="text-[13px]">{sl.label}</Label>
              <span className="font-mono text-[13px] tabular-nums text-muted-foreground">{sl.value}</span>
            </div>
            <Slider
              value={[sl.value]}
              onValueChange={([v]) => { sl.setter(v); s.debouncedUpdate(sl.key, v) }}
              min={sl.min} max={sl.max} step={sl.step}
            />
          </div>
        ))}
      </div>

      <div className="space-y-4">
        <h3 className="text-[11px] font-semibold text-muted-foreground/50 uppercase tracking-widest">Goals</h3>
        {s.goalSliders.map(sl => (
          <div key={sl.key} className="space-y-2">
            <div className="flex justify-between text-sm">
              <Label className="text-[13px]">{sl.label}</Label>
              <span className="font-mono text-[13px] tabular-nums text-muted-foreground">{sl.value}</span>
            </div>
            <Slider
              value={[sl.value]}
              onValueChange={([v]) => { sl.setter(v); s.debouncedUpdate(sl.key, v) }}
              min={sl.min} max={sl.max} step={sl.step}
            />
          </div>
        ))}
      </div>

      <div className="space-y-4">
        <h3 className="text-[11px] font-semibold text-muted-foreground/50 uppercase tracking-widest">Options</h3>
        <div className="space-y-3">
          <div className="flex items-center justify-between py-1">
            <Label className="text-[13px]">Auto-start next session</Label>
            <Switch checked={s.autoStartTimer} onCheckedChange={s.setAutoStartTimer} />
          </div>
          <div className="flex items-center justify-between py-1">
            <Label className="text-[13px]">Breathing after break</Label>
            <Switch checked={s.autoBreathingAfterBreak} onCheckedChange={s.setAutoBreathingAfterBreak} />
          </div>
          <div className="flex items-center justify-between py-1">
            <Label className="text-[13px]">Browser Notifications</Label>
            <Switch checked={s.notificationsEnabled} onCheckedChange={s.setNotificationsEnabled} />
          </div>
          {s.notificationsEnabled && (
            <div className="pl-4 space-y-3 border-l-2 border-foreground/5">
              <div className="flex items-center justify-between py-1">
                <Label className="text-[13px] text-muted-foreground">Work complete</Label>
                <Switch checked={s.notifyWorkComplete} onCheckedChange={s.setNotifyWorkComplete} />
              </div>
              <div className="flex items-center justify-between py-1">
                <Label className="text-[13px] text-muted-foreground">Break complete</Label>
                <Switch checked={s.notifyBreakComplete} onCheckedChange={s.setNotifyBreakComplete} />
              </div>
              <div className="flex items-center justify-between py-1">
                <Label className="text-[13px] text-muted-foreground">Idle reminder</Label>
                <Switch checked={s.notifyIdleReminder} onCheckedChange={s.setNotifyIdleReminder} />
              </div>
            </div>
          )}
          <div className="flex items-center justify-between py-1">
            <Label className="text-[13px]">Session Feedback</Label>
            <div className="grid grid-cols-3 gap-0.5 bg-muted/60 rounded-lg p-0.5">
              {(["off", "occasionally", "always"] as const).map(opt => (
                <button
                  key={opt}
                  onClick={() => s.setSessionNoteFrequency(opt)}
                  className={cn(
                    "px-2.5 py-1 rounded-md text-xs font-medium transition-all whitespace-nowrap",
                    s.sessionNoteFrequency === opt ? "bg-background shadow-sm text-foreground" : "text-muted-foreground/60 hover:text-foreground"
                  )}
                >
                  {opt === "off" ? "Off" : opt === "occasionally" ? "Sometimes" : "Always"}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
