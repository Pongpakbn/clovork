"use client"

import { Play } from "lucide-react"
import { Slider } from "@/components/ui/slider"
import { SettingsGroup } from "@/components/settings/settings-group"
import { useSettings } from "@/hooks/use-settings"
import { ALARM_SOUNDS, playAlarm } from "@/lib/audio"
import { cn } from "@/lib/utils"

export function AlarmSoundSection() {
  const { alarmSound, setAlarmSound, alarmVolume, setAlarmVolume } = useSettings()

  return (
    <SettingsGroup title="Alert Sound">
      <div className="grid grid-cols-3 gap-2">
        {ALARM_SOUNDS.map(sound => (
          <button
            key={sound.id}
            aria-pressed={alarmSound === sound.id}
            onClick={() => {
              setAlarmSound(sound.id)
              playAlarm(sound.id, alarmVolume / 100).catch(() => {})
            }}
            className={cn(
              "flex items-center justify-center gap-1.5 p-2.5 rounded-xl border transition-all text-xs",
              alarmSound === sound.id ? "border-foreground/20 bg-foreground/5" : "border-border/50 hover:border-foreground/10"
            )}
          >
            <Play className="h-3 w-3" aria-hidden="true" />
            {sound.name}
          </button>
        ))}
      </div>
      <div className="flex items-center justify-between pt-1">
        <span className="text-xs text-muted-foreground">Alarm Volume</span>
        <span className="text-xs text-muted-foreground font-mono">{alarmVolume}%</span>
      </div>
      {/* Alarm volume stays independent of the ambient sound mixer. */}
      <Slider aria-label="Alarm volume" value={[alarmVolume]} onValueChange={v => setAlarmVolume(v[0])} max={100} step={5} />
    </SettingsGroup>
  )
}
