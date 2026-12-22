"use client"

import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { cn } from "@/lib/utils"
import { useSettings } from "@/hooks/use-settings"
import { SettingsGroup } from "@/components/settings/settings-group"
import { DataSection } from "@/components/settings/sections/data-section"
import { AlarmSoundSection } from "@/components/settings/sections/alarm-sound-section"

export function TimerSection() {
  const s = useSettings()

  return (
    <div className="space-y-8 pb-8">
      <SettingsGroup title="Preset">
        <div className="grid grid-cols-3 gap-2">
          {([
            { label: "Classic", desc: "25/5/15", work: 25, short: 5, long: 15, sessions: 4 },
            { label: "Sprint", desc: "15/3/10", work: 15, short: 3, long: 10, sessions: 3 },
            { label: "Deep Work", desc: "50/10/20", work: 50, short: 10, long: 20, sessions: 2 },
          ] as const).map(p => {
            const isActive = s.workDuration === p.work && s.shortBreakDuration === p.short && s.longBreakDuration === p.long && s.sessionsBeforeLongBreak === p.sessions
            return (
              <button
                key={p.label}
                onClick={() => {
                  s.setDurationValues({
                    workDuration: p.work,
                    shortBreakDuration: p.short,
                    longBreakDuration: p.long,
                    sessionsBeforeLongBreak: p.sessions,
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
      </SettingsGroup>

      <SettingsGroup title="Durations" className="space-y-4">
        {s.durationSliders.map(sl => (
          <div key={sl.key} className="space-y-2">
            <div className="flex justify-between text-sm">
              <Label className="text-[13px]">{sl.label}</Label>
              <span className="font-mono text-[13px] tabular-nums text-muted-foreground">{sl.value}</span>
            </div>
            <Slider
              value={[sl.value]}
              onValueChange={([v]) => s.setDurationValues({ [sl.key]: v })}
              min={sl.min} max={sl.max} step={sl.step}
            />
          </div>
        ))}
      </SettingsGroup>

      <SettingsGroup title="Options" className="space-y-4">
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
        </div>
      </SettingsGroup>

      <AlarmSoundSection />
      <DataSection />
    </div>
  )
}
