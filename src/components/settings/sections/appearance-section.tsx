"use client"

import { useRef } from "react"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { ALARM_SOUNDS, playAlarm } from "@/lib/audio"
import Image from "next/image"
import { TIMER_THEMES, type TimerThemeType } from "@/lib/themes"
import { BUILT_IN_BACKGROUNDS } from "@/components/timer/animated-background"
import { MASCOT_OPTIONS } from "@/lib/mascots"
import { Play, Upload, FlipHorizontal } from "lucide-react"
import { useSettings } from "@/hooks/use-settings"
import { useSessionState } from "@/hooks/use-session-state"

export function AppearanceSection() {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const s = useSettings()
  const { displayStyle, setDisplayStyle } = useSessionState()

  return (
    <div className="space-y-8 pb-8">
      <div className="space-y-3">
        <h3 className="text-[11px] font-semibold text-muted-foreground/50 uppercase tracking-widest">Display Style</h3>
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
      </div>

      <div className="space-y-3">
        <h3 className="text-[11px] font-semibold text-muted-foreground/50 uppercase tracking-widest">Alert Sound</h3>
        <div className="grid grid-cols-3 gap-2">
          {ALARM_SOUNDS.map(sound => (
            <button
              key={sound.id}
              onClick={() => { s.setAlarmSound(sound.id); playAlarm(sound.id) }}
              className={cn(
                "flex items-center justify-center gap-1.5 p-2.5 rounded-xl border transition-all text-xs",
                s.alarmSound === sound.id ? "border-foreground/20 bg-foreground/5" : "border-border/50 hover:border-foreground/10"
              )}
            >
              <Play className="h-3 w-3" />
              {sound.name}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        <h3 className="text-[11px] font-semibold text-muted-foreground/50 uppercase tracking-widest">Timer Theme</h3>
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {(Object.entries(TIMER_THEMES) as [TimerThemeType, typeof TIMER_THEMES[TimerThemeType]][]).map(([id, theme]) => (
            <button
              key={id}
              onClick={() => s.setTimerTheme(id)}
              className={cn(
                "flex flex-col items-center gap-1 p-2.5 rounded-xl border transition-all text-xs",
                s.timerTheme === id ? "border-foreground/20 bg-foreground/5" : "border-border/50 hover:border-foreground/10"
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
      </div>

      <div className="space-y-3">
        <h3 className="text-[11px] font-semibold text-muted-foreground/50 uppercase tracking-widest">Clock</h3>
        <div className="flex items-center justify-between py-1">
          <Label className="text-[13px]">Clock Format</Label>
          <div className="grid grid-cols-2 gap-0.5 bg-muted/60 rounded-lg p-0.5">
            <button
              onClick={() => s.setClockFormat("12h")}
              className={cn("px-3 py-1 rounded-md text-xs font-medium transition-all", s.clockFormat === "12h" ? "bg-background shadow-sm" : "text-muted-foreground/60")}
            >12h</button>
            <button
              onClick={() => s.setClockFormat("24h")}
              className={cn("px-3 py-1 rounded-md text-xs font-medium transition-all", s.clockFormat === "24h" ? "bg-background shadow-sm" : "text-muted-foreground/60")}
            >24h</button>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <h3 className="text-[11px] font-semibold text-muted-foreground/50 uppercase tracking-widest">Companion</h3>
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {MASCOT_OPTIONS.filter(m => m.id !== "custom").map(m => (
            <button
              key={m.id}
              onClick={() => s.setMascot(m.id)}
              className={cn(
                "flex flex-col items-center gap-1 p-2 rounded-xl border transition-all",
                s.mascot === m.id ? "border-foreground/20 bg-foreground/5" : "border-border/50 hover:border-foreground/10"
              )}
            >
              <Image src={m.src} alt={m.name} width={40} height={40} className="object-contain" unoptimized />
              <span className="text-xs truncate w-full text-center">{m.name}</span>
            </button>
          ))}
          <button
            onClick={() => s.setMascot("custom")}
            className={cn(
              "flex flex-col items-center gap-1 p-2 rounded-xl border transition-all",
              s.mascot === "custom" ? "border-foreground/20 bg-foreground/5" : "border-border/50 hover:border-foreground/10"
            )}
          >
            {s.customMascotUrl ? (
              <Image src={s.customMascotUrl} alt="Custom" width={40} height={40} className="object-contain" unoptimized />
            ) : (
              <div className="w-10 h-10 rounded bg-muted/50 flex items-center justify-center text-xs text-muted-foreground/60">Link</div>
            )}
            <span className="text-xs truncate w-full text-center">Custom</span>
          </button>
        </div>
        {s.mascot === "custom" && (
          <div className="space-y-2 pt-1">
            <Label className="text-xs text-muted-foreground">Paste image or GIF URL</Label>
            <div className="flex gap-2">
              <input
                type="url"
                value={s.customMascotUrlInput}
                onChange={e => s.setCustomMascotUrlInput(e.target.value)}
                placeholder="https://..."
                className="flex-1 px-3 py-1.5 rounded-lg border border-border/50 bg-transparent text-xs focus:outline-none focus:border-foreground/20"
              />
              <Button size="sm" className="text-xs h-8" onClick={s.saveCustomMascotUrl}>Save</Button>
            </div>
          </div>
        )}
      </div>

      <div className="space-y-3">
        <h3 className="text-[11px] font-semibold text-muted-foreground/50 uppercase tracking-widest">Background</h3>
        <div className="grid grid-cols-3 gap-2">
          {BUILT_IN_BACKGROUNDS.map(bg => (
            <button
              key={bg.id}
              onClick={() => s.setBackgroundId(bg.id)}
              className={cn(
                "relative flex flex-col items-center gap-1 p-2 rounded-xl border transition-all overflow-hidden",
                s.backgroundId === bg.id ? "border-foreground/20 bg-foreground/5" : "border-border/50 hover:border-foreground/10"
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
            onClick={() => s.setBackgroundId("custom")}
            className={cn(
              "relative flex flex-col items-center gap-1 p-2 rounded-xl border transition-all overflow-hidden",
              s.backgroundId === "custom" ? "border-foreground/20 bg-foreground/5" : "border-border/50 hover:border-foreground/10"
            )}
          >
            <div className="w-full aspect-video rounded-md bg-muted/40 flex items-center justify-center text-xs text-muted-foreground/60">
              {s.isUploading ? "Uploading..." : "Custom"}
            </div>
            <span className="text-xs truncate w-full text-center">Custom</span>
          </button>
        </div>
        {s.backgroundId === "custom" && (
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
              <Label className="text-xs text-muted-foreground">Or paste URL</Label>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={s.customUrlInput}
                  onChange={e => s.setCustomUrlInput(e.target.value)}
                  placeholder="https://..."
                  className="flex-1 px-3 py-1.5 rounded-lg border border-border/50 bg-transparent text-xs focus:outline-none focus:border-foreground/20"
                />
                <Button size="sm" className="text-xs h-8" onClick={s.saveCustomBackground}>Save</Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
