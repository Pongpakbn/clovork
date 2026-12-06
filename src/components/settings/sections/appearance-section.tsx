"use client"

import { useRef } from "react"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { cn } from "@/lib/utils"
import { ALARM_SOUNDS, playAlarm } from "@/lib/audio"
import Image from "next/image"
import { TIMER_THEMES, type TimerThemeType } from "@/lib/themes"
import { BUILT_IN_BACKGROUNDS } from "@/components/timer/animated-background"
import { MASCOT_OPTIONS } from "@/lib/mascots"
import { PLAYER_SKINS } from "@/lib/store/types"
import { SKIN_LABELS } from "@/components/timer/player-skins"
import type { TimerPosition } from "@/lib/store/types"
import { Play, Upload, FlipHorizontal } from "lucide-react"
import { useSettings } from "@/hooks/use-settings"
import { useSessionState } from "@/hooks/use-session-state"
import { SettingsGroup } from "@/components/settings/settings-group"

function DisplayStyleSection() {
  const { displayStyle, setDisplayStyle } = useSessionState()

  return (
    <SettingsGroup title="Display Style">
      <div className="flex gap-3">
        <Button
          variant={displayStyle === "circle" ? "default" : "outline"}
          className="flex-1 gap-2"
          onClick={() => setDisplayStyle("circle")}
        >
          <div className="h-3 w-3 rounded-full border-2 border-current" />
          Circle
        </Button>
        <Button
          variant={displayStyle === "flip" ? "default" : "outline"}
          className="flex-1 gap-2"
          onClick={() => setDisplayStyle("flip")}
        >
          <FlipHorizontal className="h-4 w-4" />
          Flip
        </Button>
      </div>
    </SettingsGroup>
  )
}

function AlarmSoundSection() {
  const { alarmSound, setAlarmSound, alarmVolume, setAlarmVolume } = useSettings()

  return (
    <SettingsGroup title="Alert Sound">
      <div className="grid grid-cols-3 gap-2">
        {ALARM_SOUNDS.map(sound => (
          <button
            key={sound.id}
            onClick={() => { setAlarmSound(sound.id); playAlarm(sound.id, alarmVolume / 100) }}
            className={cn(
              "flex items-center justify-center gap-1.5 p-2.5 rounded-xl border transition-all text-xs",
              alarmSound === sound.id ? "border-foreground/20 bg-foreground/5" : "border-border/50 hover:border-foreground/10"
            )}
          >
            <Play className="h-3 w-3" />
            {sound.name}
          </button>
        ))}
      </div>
      {/* Separate from the Sound popover's Master Volume on purpose: that
          one drives the ambient mixer, and quieting ambience shouldn't
          silence the alarm with it. */}
      <div className="flex items-center justify-between pt-1">
        <span className="text-xs text-muted-foreground">Alarm Volume</span>
        <span className="text-xs text-muted-foreground font-mono">{alarmVolume}%</span>
      </div>
      <Slider value={[alarmVolume]} onValueChange={v => setAlarmVolume(v[0])} max={100} step={5} />
    </SettingsGroup>
  )
}

function TimerThemeSection() {
  const { timerTheme, setTimerTheme } = useSettings()

  return (
    <SettingsGroup title="Timer Theme">
      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
        {(Object.entries(TIMER_THEMES) as [TimerThemeType, typeof TIMER_THEMES[TimerThemeType]][]).map(([id, theme]) => (
          <button
            key={id}
            onClick={() => setTimerTheme(id)}
            className={cn(
              "flex flex-col items-center gap-1 p-2.5 rounded-xl border transition-all text-xs",
              timerTheme === id ? "border-foreground/20 bg-foreground/5" : "border-border/50 hover:border-foreground/10"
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
    </SettingsGroup>
  )
}

function MascotSection() {
  const {
    mascot, setMascot,
    customMascotUrl, customMascotUrlInput, setCustomMascotUrlInput, saveCustomMascotUrl,
  } = useSettings()

  return (
    <SettingsGroup title="Companion">
      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
        {MASCOT_OPTIONS.filter(m => m.id !== "custom").map(m => (
          <button
            key={m.id}
            onClick={() => setMascot(m.id)}
            className={cn(
              "flex flex-col items-center gap-1 p-2 rounded-xl border transition-all",
              mascot === m.id ? "border-foreground/20 bg-foreground/5" : "border-border/50 hover:border-foreground/10"
            )}
          >
            <Image src={m.src} alt={m.name} width={40} height={40} className="object-contain" unoptimized />
            <span className="text-xs truncate w-full text-center">{m.name}</span>
          </button>
        ))}
        <button
          onClick={() => setMascot("custom")}
          className={cn(
            "flex flex-col items-center gap-1 p-2 rounded-xl border transition-all",
            mascot === "custom" ? "border-foreground/20 bg-foreground/5" : "border-border/50 hover:border-foreground/10"
          )}
        >
          {customMascotUrl ? (
            <Image src={customMascotUrl} alt="Custom" width={40} height={40} className="object-contain" unoptimized />
          ) : (
            <div className="w-10 h-10 rounded bg-muted/50 flex items-center justify-center text-xs text-muted-foreground/60">Link</div>
          )}
          <span className="text-xs truncate w-full text-center">Custom</span>
        </button>
      </div>
      {mascot === "custom" && (
        <div className="space-y-2 pt-1">
          <Label className="text-xs text-muted-foreground">Paste image or GIF URL</Label>
          <div className="flex gap-2">
            <input
              type="url"
              value={customMascotUrlInput}
              onChange={e => setCustomMascotUrlInput(e.target.value)}
              placeholder="https://..."
              className="flex-1 px-3 py-1.5 rounded-lg border border-border/50 bg-transparent text-xs focus:outline-none focus:border-foreground/20"
            />
            <Button size="sm" className="text-xs h-8" onClick={saveCustomMascotUrl}>Save</Button>
          </div>
        </div>
      )}
    </SettingsGroup>
  )
}

function BackgroundSection() {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const {
    backgroundId, setBackgroundId,
    isUploading, uploadFile,
    customUrlInput, setCustomUrlInput, saveCustomBackground,
  } = useSettings()

  return (
    <SettingsGroup title="Background">
      <div className="grid grid-cols-3 gap-2">
        {BUILT_IN_BACKGROUNDS.map(bg => (
          <button
            key={bg.id}
            onClick={() => setBackgroundId(bg.id)}
            className={cn(
              "relative flex flex-col items-center gap-1 p-2 rounded-xl border transition-all overflow-hidden",
              backgroundId === bg.id ? "border-foreground/20 bg-foreground/5" : "border-border/50 hover:border-foreground/10"
            )}
          >
            {bg.id === "none" ? (
              <div className="w-full aspect-video rounded-md bg-muted/40 flex items-center justify-center text-xs text-muted-foreground/60">Off</div>
            ) : (
              <div className="w-full aspect-video rounded-md bg-cover bg-center" style={{ backgroundImage: `url(${bg.thumbnail})` }} />
            )}
            <span className="text-xs truncate w-full text-center">{bg.name}</span>
          </button>
        ))}
        <button
          onClick={() => setBackgroundId("custom")}
          className={cn(
            "relative flex flex-col items-center gap-1 p-2 rounded-xl border transition-all overflow-hidden",
            backgroundId === "custom" ? "border-foreground/20 bg-foreground/5" : "border-border/50 hover:border-foreground/10"
          )}
        >
          <div className="w-full aspect-video rounded-md bg-muted/40 flex items-center justify-center text-xs text-muted-foreground/60">
            {isUploading ? "Uploading..." : "Custom"}
          </div>
          <span className="text-xs truncate w-full text-center">Custom</span>
        </button>
      </div>
      {backgroundId === "custom" && (
        <div className="space-y-3 pt-1">
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">Upload Image or Video</Label>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/mp4,video/webm"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) uploadFile(file)
                e.target.value = ""
              }}
            />
            <Button
              variant="outline"
              size="sm"
              className="text-xs h-8 gap-1.5 w-full"
              disabled={isUploading}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-3.5 w-3.5" />
              {isUploading ? "Uploading..." : "Choose File"}
            </Button>
          </div>
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">Or paste URL</Label>
            <div className="flex gap-2">
              <input
                type="url"
                value={customUrlInput}
                onChange={e => setCustomUrlInput(e.target.value)}
                placeholder="https://..."
                className="flex-1 px-3 py-1.5 rounded-lg border border-border/50 bg-transparent text-xs focus:outline-none focus:border-foreground/20"
              />
              <Button size="sm" className="text-xs h-8" onClick={saveCustomBackground}>Save</Button>
            </div>
          </div>
        </div>
      )}
    </SettingsGroup>
  )
}

const POSITION_OPTIONS: { id: TimerPosition; label: string }[] = [
  { id: "top-left", label: "Top left" },
  { id: "center", label: "Center" },
  { id: "top-right", label: "Top right" },
  { id: "bottom-left", label: "Bottom left" },
]

function TimerPlacementSection() {
  const { timerPosition, setTimerPosition, timerOpacity, setTimerOpacity } = useSettings()

  return (
    <SettingsGroup title="Timer Placement">
      <div className="grid grid-cols-2 gap-2">
        {POSITION_OPTIONS.map(opt => (
          <button
            key={opt.id}
            onClick={() => setTimerPosition(opt.id)}
            className={cn(
              "p-2.5 rounded-xl border transition-all text-xs",
              timerPosition === opt.id ? "border-foreground/20 bg-foreground/5" : "border-border/50 hover:border-foreground/10"
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>
      <div className="flex items-center justify-between pt-1">
        <span className="text-xs text-muted-foreground">Timer Opacity</span>
        <span className="text-xs text-muted-foreground font-mono">{timerOpacity}%</span>
      </div>
      <Slider value={[timerOpacity]} onValueChange={v => setTimerOpacity(v[0])} min={15} max={100} step={5} />
    </SettingsGroup>
  )
}

function PlayerStyleSection() {
  const { playerSkin, setPlayerSkin, playerLyrics, setPlayerLyrics } = useSettings()
  return (
    <SettingsGroup title="YouTube Player Style">
      <div className="grid grid-cols-2 gap-2">
        {PLAYER_SKINS.map(id => (
          <button
            key={id}
            onClick={() => setPlayerSkin(id)}
            className={cn(
              "p-2.5 rounded-xl border transition-all text-xs",
              playerSkin === id ? "border-foreground/20 bg-foreground/5" : "border-border/50 hover:border-foreground/10"
            )}
          >
            {SKIN_LABELS[id]}
          </button>
        ))}
      </div>
      <label className="flex items-center justify-between pt-1 text-xs text-muted-foreground">
        Show lyrics (matched from the video title, may be wrong)
        <input type="checkbox" checked={playerLyrics} onChange={e => setPlayerLyrics(e.target.checked)} />
      </label>
    </SettingsGroup>
  )
}

export function AppearanceSection() {
  return (
    <div className="space-y-8 pb-8">
      <DisplayStyleSection />
      <PlayerStyleSection />
      <TimerPlacementSection />
      <AlarmSoundSection />
      <TimerThemeSection />
      <MascotSection />
      <BackgroundSection />
    </div>
  )
}
