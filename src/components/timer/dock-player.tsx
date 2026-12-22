"use client"

import { useState } from "react"
import Image from "next/image"
import { Music, Palette, Pause, Play, Repeat, Shuffle, SkipBack, SkipForward, Volume2, X } from "lucide-react"
import { Slider } from "@/components/ui/slider"
import { DOCK_PILL } from "@/components/timer/dock-styles"

const clock = (total: number) => {
  const t = Math.max(0, Math.floor(total))
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`
}

interface DockPlayerProps {
  title: string
  author?: string
  cover: string | null
  playing: boolean
  duration: number
  position: number
  disabled: boolean
  // Separate from `disabled`: with the music off, Play alone stays usable and turns it back on.
  toggleDisabled: boolean
  onPrevious: () => void
  onToggle: () => void
  onNext: () => void
  onSeek: (seconds: number) => void
  onStyle: () => void
  // Absent while the music is already off.
  onTurnOff?: () => void
  shuffle: boolean
  repeat: boolean
  onShuffle: () => void
  onRepeat: () => void
  styleLabel: string
  volume: number
  onVolume: (value: number) => void
  // Nothing is loaded (no song picked yet, or the music is off/muted): the bar stays in place with a hint.
  idleHint?: string
}

/** The now-playing player of the "Bottom bar" skin: one compact row inside the bottom bar. */
export function DockPlayer({ title, author, shuffle, repeat, onShuffle, onRepeat, cover, playing, duration, position, disabled, toggleDisabled, onPrevious, onToggle, onNext, onSeek, onStyle, onTurnOff, styleLabel, volume, onVolume, idleHint }: DockPlayerProps) {
  const [scrub, setScrub] = useState<number | null>(null)
  const max = Math.max(1, Math.floor(duration))
  const shown = Math.min(scrub ?? position, max)
  const btn =
    "flex size-9 shrink-0 items-center justify-center rounded-full text-foreground transition-colors hover:bg-accent disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"

  const toggle = (on: boolean) => `${btn} ${on ? "text-primary" : "text-muted-foreground"}`

  return (
    <div className={`${DOCK_PILL} relative flex items-center gap-4 px-4 py-2.5`}>
      {onTurnOff && (
        <button
          type="button"
          className="absolute -right-2 -top-2 flex size-6 items-center justify-center rounded-full border border-border bg-background text-muted-foreground shadow-md transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={onTurnOff}
          aria-label="Turn off music"
          title="Turn off music"
        >
          <X className="size-3.5" />
        </button>
      )}
      <span className="relative hidden size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-linear-to-br from-violet-500 to-pink-500 sm:grid">
        {cover ? <Image src={cover} alt="" fill sizes="48px" unoptimized className="object-cover" /> : <Music className="size-5 text-white/80" aria-hidden />}
      </span>
      <div className="min-w-0 flex-1">
        <p className={`truncate text-base leading-tight ${idleHint ? "text-sm text-muted-foreground" : "font-bold"}`}>{idleHint ?? (title || "—")}</p>
        {!idleHint && <p className="truncate text-xs text-muted-foreground">{author || "\u00a0"}</p>}
        <div className="mt-1.5 flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
          <span className="w-8 text-right">{clock(shown)}</span>
          <input
            type="range"
            min={0}
            max={max}
            step={1}
            value={shown}
            disabled={disabled || duration <= 0}
            aria-label="Seek"
            className="h-1 min-w-0 flex-1 cursor-pointer accent-foreground"
            onChange={e => setScrub(Number(e.target.value))}
            onPointerUp={() => {
              if (scrub !== null) {
                onSeek(scrub)
                setScrub(null)
              }
            }}
            onKeyUp={() => {
              if (scrub !== null) {
                onSeek(scrub)
                setScrub(null)
              }
            }}
          />
          <span className="w-8">{duration > 0 ? clock(duration) : "—"}</span>
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-center gap-1">
        <div className="flex items-center">
          <button type="button" className={toggle(shuffle)} aria-pressed={shuffle} onClick={onShuffle} aria-label="Shuffle" title="Shuffle">
            <Shuffle className="size-4" />
          </button>
          <button type="button" className={btn} disabled={disabled} onClick={onPrevious} aria-label="Previous track">
            <SkipBack className="size-4" />
          </button>
          <button
            type="button"
            className="mx-1 flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-foreground text-foreground transition-colors hover:bg-accent disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            disabled={toggleDisabled}
            onClick={onToggle}
            aria-label={playing ? "Pause" : "Play"}
          >
            {playing ? <Pause className="size-5" /> : <Play className="size-5" />}
          </button>
          <button type="button" className={btn} disabled={disabled} onClick={onNext} aria-label="Next track">
            <SkipForward className="size-4" />
          </button>
          <button type="button" className={toggle(repeat)} aria-pressed={repeat} onClick={onRepeat} aria-label="Repeat" title="Repeat">
            <Repeat className="size-4" />
          </button>
          <button type="button" className={`${btn} text-muted-foreground`} onClick={onStyle} aria-label={`Player position: ${styleLabel} (click to change)`} title={`Player position: ${styleLabel}`}>
            <Palette className="size-4" />
          </button>
        </div>
        <div className="flex items-center gap-2">
          <Volume2 className="size-4 text-muted-foreground" aria-hidden />
          <Slider value={[volume]} onValueChange={v => onVolume(v[0])} max={100} step={5} aria-label="Music volume" className="w-32" />
        </div>
      </div>
    </div>
  )
}
