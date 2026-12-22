"use client"

import { useRef, type ReactNode } from "react"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { cn } from "@/lib/utils"
import { ALARM_SOUNDS, playAlarm } from "@/lib/audio"
import Image from "next/image"
import { TIMER_THEMES, type TimerThemeType } from "@/lib/themes"
import { BUILT_IN_BACKGROUNDS, SHUFFLE_ID, type ShuffleSource } from "@/lib/backgrounds"
import { MASCOT_OPTIONS } from "@/lib/mascots"
import { PLAYER_SKINS } from "@/lib/store/types"
import { SKIN_LABELS } from "@/components/timer/player-skins"
import { Play, Shuffle, Upload, FlipHorizontal, X } from "lucide-react"
import { useSettings } from "@/hooks/use-settings"
import { useUploads } from "@/hooks/use-uploads"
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

function BackgroundTile({ name, selected, onSelect, children }: {
  name: string
  selected: boolean
  onSelect: () => void
  children: ReactNode
}) {
  return (
    <button
      onClick={onSelect}
      title={name}
      aria-pressed={selected}
      className={cn(
        "relative flex w-full flex-col items-center gap-1 p-2 rounded-xl border transition-all overflow-hidden",
        selected ? "border-foreground/20 bg-foreground/5" : "border-border/50 hover:border-foreground/10"
      )}
    >
      {children}
      <span className="text-xs truncate w-full text-center">{name}</span>
    </button>
  )
}

const TILE_TEXT = "w-full aspect-video rounded-md bg-muted/40 flex items-center justify-center text-xs text-muted-foreground/60"
const TILE_IMAGE = "w-full aspect-video rounded-md bg-cover bg-center"

const SHUFFLE_SOURCE_LABELS: Record<ShuffleSource, string> = {
  all: "Everything",
  builtin: "Built-in",
  uploads: "My uploads",
}

function ShuffleOptions({ hasUploads }: { hasUploads: boolean }) {
  const { shuffleSource, setShuffleSource } = useSettings()

  return (
    <div className="space-y-2 pt-1">
      <Label className="text-xs text-muted-foreground">Shuffle from</Label>
      <div className="grid grid-cols-3 gap-2">
        {(Object.entries(SHUFFLE_SOURCE_LABELS) as [ShuffleSource, string][]).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setShuffleSource(id)}
            aria-pressed={shuffleSource === id}
            className={cn(
              "p-2 rounded-xl border transition-all text-xs",
              shuffleSource === id ? "border-foreground/20 bg-foreground/5" : "border-border/50 hover:border-foreground/10"
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        {shuffleSource === "uploads" && !hasUploads
          ? "Nothing uploaded yet, so the built-in ones are used until you add a file."
          : "Changes each time the timer moves between focus and a break."}
      </p>
    </div>
  )
}

function BackgroundSection() {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const {
    backgroundId, setBackgroundId, customBackgroundUrl,
    isUploading, uploadFiles, removeUpload,
    customUrlInput, setCustomUrlInput, saveCustomBackground,
  } = useSettings()
  const uploads = useUploads()

  return (
    <SettingsGroup title="Background">
      <div className="grid grid-cols-3 gap-2">
        <BackgroundTile name="Shuffle" selected={backgroundId === SHUFFLE_ID} onSelect={() => setBackgroundId(SHUFFLE_ID)}>
          <div className={TILE_TEXT}><Shuffle className="h-4 w-4" /></div>
        </BackgroundTile>
        {BUILT_IN_BACKGROUNDS.map(bg => (
          <BackgroundTile key={bg.id} name={bg.name} selected={backgroundId === bg.id} onSelect={() => setBackgroundId(bg.id)}>
            {bg.id === "none" ? (
              <div className={TILE_TEXT}>Off</div>
            ) : (
              <div className={TILE_IMAGE} style={{ backgroundImage: `url(${bg.thumbnail})` }} />
            )}
          </BackgroundTile>
        ))}
        {customBackgroundUrl && (
          <BackgroundTile name="Custom" selected={backgroundId === "custom"} onSelect={() => setBackgroundId("custom")}>
            <div className={TILE_TEXT}>Custom</div>
          </BackgroundTile>
        )}
        {uploads.map(upload => (
          <div key={upload.ref} className="relative">
            <BackgroundTile name={upload.name} selected={backgroundId === upload.ref} onSelect={() => setBackgroundId(upload.ref)}>
              {upload.isVideo ? (
                // Not played: the first frame is enough to recognise it
                <video src={upload.url ?? undefined} muted playsInline preload="metadata" className="w-full aspect-video rounded-md bg-muted/40 object-cover" />
              ) : (
                <div className={TILE_IMAGE} style={{ backgroundImage: upload.url ? `url(${upload.url})` : undefined }} />
              )}
            </BackgroundTile>
            <button
              onClick={() => removeUpload(upload.ref)}
              aria-label={`Remove ${upload.name}`}
              title="Remove"
              className="absolute right-1 top-1 flex size-6 items-center justify-center rounded-full border border-border bg-background text-muted-foreground shadow-md transition-colors hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          </div>
        ))}
      </div>
      {backgroundId === SHUFFLE_ID && <ShuffleOptions hasUploads={uploads.length > 0} />}
      <div className="space-y-2 pt-1">
        <Label className="text-xs text-muted-foreground">Upload images or videos (kept in this browser only)</Label>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*,video/mp4,video/webm"
          aria-label="Upload backgrounds"
          className="hidden"
          onChange={(e) => {
            const files = Array.from(e.target.files ?? [])
            if (files.length > 0) uploadFiles(files)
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
          {isUploading ? "Uploading..." : "Choose Files"}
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
    </SettingsGroup>
  )
}

function TimerPlacementSection() {
  const { setTimerPos, timerOpacity, setTimerOpacity, timerScale, setTimerScale } = useSettings()

  return (
    <SettingsGroup title="Timer Position">
      <p className="text-xs text-muted-foreground">
        Drag the timer digits anywhere on the screen to move it.
      </p>
      <Button variant="outline" size="sm" className="text-xs h-8 w-full" onClick={() => setTimerPos(0, 0)}>
        Reset position
      </Button>
      <div className="flex items-center justify-between pt-1">
        <span className="text-xs text-muted-foreground">Timer Opacity</span>
        <span className="text-xs text-muted-foreground font-mono">{timerOpacity}%</span>
      </div>
      <Slider value={[timerOpacity]} onValueChange={v => setTimerOpacity(v[0])} min={15} max={100} step={5} />
      <div className="flex items-center justify-between pt-1">
        <span className="text-xs text-muted-foreground">Timer Size</span>
        <span className="text-xs text-muted-foreground font-mono">{timerScale}%</span>
      </div>
      <Slider value={[timerScale]} onValueChange={v => setTimerScale(v[0])} min={50} max={150} step={5} aria-label="Timer size" />
    </SettingsGroup>
  )
}

function PlayerStyleSection() {
  const { playerSkin, setPlayerSkin } = useSettings()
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
