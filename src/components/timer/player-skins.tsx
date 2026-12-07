"use client"

import { useEffect, useRef, useState } from "react"
import Image from "next/image"
import { AnimatePresence, motion } from "framer-motion"
import { ChevronsLeft, ChevronsRight, Maximize2, Mic2, Minimize2, Palette, Pause, Play, Search, SkipBack, SkipForward, Volume1, Volume2, VolumeX } from "lucide-react"
import { splitClock } from "@/lib/utils"
import { activeLyricIndex, parseLrc, type LyricLine } from "@/lib/lyrics"
import { LYRIC_OFFSET_STEP, formatLyricOffset } from "@/lib/lyric-offset"
import type { PlayerSkin } from "@/lib/store/types"

// Artwork for the now-playing card. These are decoration only: the real
// YouTube player stays mounted, visible and unobstructed in the card's own
// slot below them (YouTube's embed policy asks for that), and the transport
// controls stay the card's.

export const SKIN_LABELS: Record<PlayerSkin, string> = {
  spotify: "Cover",
  island: "Top bar",
}

interface ArtProps {
  title: string
  cover: string | null
  playing: boolean
  progress: number // 0..1
  duration?: number
  position?: number
}

// ── Lyrics ──────────────────────────────────────────────────────────────────

// A precise playback clock for lyrics: the last polled time (not rounded to whole seconds), the
// moment it was polled (performance.now()), and whether it is playing. Lyrics extrapolate from it
// between polls, so fast lines (rap) change on time instead of up to ~1.5s late.
// time: playback seconds (already shifted by the user's nudge) as of performance.now() = at.
// offset: that nudge, so a change to it is applied at once instead of being smoothed away.
export interface LyricClock { time: number; at: number; playing: boolean; offset?: number }
// Show each line a touch early: a line is read just before it is sung.
const LYRIC_LEAD = 0.25

function useLyricIndex(lines: LyricLine[] | null, clock: LyricClock | undefined, position: number): number {
  const [live, setLive] = useState(-1)
  // Last estimate, carried across polls. YouTube's reported time moves in steps, so a fresh poll
  // can read slightly behind where the previous one had counted to; without this the line would
  // flick back and forth at every boundary (very visible on fast rap lines).
  const estRef = useRef<{ time: number; at: number; offset: number } | null>(null)
  useEffect(() => {
    if (!lines || !clock?.playing) {
      estRef.current = null
      return
    }
    const offset = clock.offset ?? 0
    let timer: ReturnType<typeof setTimeout> | undefined
    // One timer per line change instead of polling: pick the line, then sleep until the next
    // line is due (a new poll re-runs this effect and re-aims the timer).
    const pick = () => {
      const now = performance.now()
      let t = clock.time + (now - clock.at) / 1000
      const prev = estRef.current
      if (prev && prev.offset === offset) {
        const carried = prev.time + (now - prev.at) / 1000
        // Never step back by a little; a big gap is a real seek, so follow it.
        if (carried > t && carried - t < 1) t = carried
      }
      estRef.current = { time: t, at: now, offset }
      const i = activeLyricIndex(lines, t + LYRIC_LEAD)
      setLive(i)
      const next = lines[i + 1]
      if (next) timer = setTimeout(pick, Math.max(16, (next.t - LYRIC_LEAD - t) * 1000 + 5))
    }
    timer = setTimeout(pick, 0)
    return () => clearTimeout(timer)
  }, [lines, clock])
  if (!lines) return -1
  if (!clock?.playing) return activeLyricIndex(lines, (clock ? clock.time : position) + LYRIC_LEAD)
  return live
}
type LyricsState =
  | { status: "loading" }
  | { status: "none" }
  | { status: "synced"; lines: LyricLine[] }
  | { status: "plain"; text: string }

const lyricsCache = new Map<string, Promise<LyricsState>>()

function fetchLyrics(title: string, duration: number): Promise<LyricsState> {
  const key = `${title}|${Math.round(duration / 5)}`
  const hit = lyricsCache.get(key)
  if (hit) return hit
  const p = fetch(`/api/lyrics?title=${encodeURIComponent(title)}&duration=${Math.round(duration)}`)
    .then(async (r): Promise<LyricsState> => {
      if (r.status === 429 || r.status >= 500) {
        lyricsCache.delete(key) // transient: let the next track change retry
        return { status: "none" }
      }
      if (!r.ok) return { status: "none" }
      const d = (await r.json()) as { synced?: string | null; plain?: string | null }
      const lines = d.synced ? parseLrc(d.synced) : []
      if (lines.length > 0) return { status: "synced", lines }
      if (d.plain?.trim()) return { status: "plain", text: d.plain.trim() }
      return { status: "none" }
    })
    .catch(() => {
      lyricsCache.delete(key)
      return { status: "none" } as LyricsState
    })
  lyricsCache.set(key, p)
  return p
}

/** Lyrics for the loaded track. Shared by every consumer through one cache. */
export function useLyrics(title: string, duration: number, enabled: boolean): LyricsState {
  const [state, setState] = useState<LyricsState>({ status: "loading" })
  // Duration is 0 until the player reports it; wait for it so the match can
  // be length-checked (a wrong recording would show the wrong words).
  const ready = enabled && !!title && duration > 0
  const key = ready ? `${title}|${Math.round(duration / 5)}` : ""
  const [prevKey, setPrevKey] = useState(key)
  if (prevKey !== key) {
    setPrevKey(key)
    setState({ status: "loading" })
  }
  useEffect(() => {
    if (!ready) return
    let alive = true
    fetchLyrics(title, duration).then(st => { if (alive) setState(st) })
    return () => { alive = false }
  }, [ready, title, duration])
  return state
}

export function LyricsPanel({ title, duration, position, clock }: { title: string; duration: number; position: number; clock?: LyricClock }) {
  const state = useLyrics(title, duration, true)
  const activeRef = useRef<HTMLParagraphElement | null>(null)
  const scrollerRef = useRef<HTMLDivElement | null>(null)
  const index = useLyricIndex(state.status === "synced" ? state.lines : null, clock, position)
  useEffect(() => {
    const el = activeRef.current
    const box = scrollerRef.current
    if (!el || !box) return
    box.scrollTo({ top: el.offsetTop - box.clientHeight / 2 + el.clientHeight / 2, behavior: "smooth" })
  }, [index])

  return (
    <div ref={scrollerRef} className="relative mx-3 mb-2 h-28 overflow-y-auto rounded-lg bg-muted/40 px-3 py-2 scrollbar-hide" aria-label="Lyrics">
      {state.status === "loading" && <p className="text-[11px] text-muted-foreground">Looking for lyrics…</p>}
      {state.status === "none" && (
        <p className="text-[11px] text-muted-foreground">No lyrics found for this track.</p>
      )}
      {state.status === "plain" && (
        <p className="text-xs leading-relaxed whitespace-pre-line text-muted-foreground">{state.text}</p>
      )}
      {state.status === "synced" &&
        state.lines.map((l, i) => (
          <p
            key={i}
            ref={i === index ? activeRef : undefined}
            className={`py-0.5 text-xs leading-snug transition-colors duration-300 ${
              i === index ? "font-semibold text-foreground" : "text-muted-foreground/60"
            }`}
          >
            {l.text || "\u00A0"}
          </p>
        ))}
    </div>
  )
}

// ── Island display ──────────────────────────────────────────────────────────
// A black notch hanging from the top edge of the page, in the style of a
// desktop "info island": cover tile, play bars, the line being sung in large
// type, and page dots. Display only: it ignores the pointer, and the card
// keeps the real player and every control.

function PlayBars({ playing }: { playing: boolean }) {
  // Playing: three bars of mixed height (a level meter). Paused: two even bars (a pause mark).
  // Deliberately still: a looping animation here made the page redraw, and re-blur the glass
  // bar behind it, on every display frame for as long as music played.
  const heights = playing ? ["45%", "100%", "70%"] : ["100%", "100%"]
  return (
    <span className="flex h-6 items-center gap-1" aria-hidden>
      {heights.map((h, i) => (
        <span key={i} className="w-1.5 rounded-full bg-white" style={{ height: h }} />
      ))}
    </span>
  )
}

// Nudge the whole song's lyrics earlier or later (per video, remembered); the middle button shows
// the current nudge and resets it. Only shown where synced lyrics are on screen.
export function LyricOffsetControl({ offset, onChange, className = "" }: { offset: number; onChange: (seconds: number) => void; className?: string }) {
  const btn = "flex size-7 items-center justify-center rounded-full text-white/70 transition-colors hover:bg-white/15 hover:text-white"
  return (
    <div role="group" aria-label="Lyrics timing" className={`flex items-center text-white ${className}`}>
      <button type="button" className={btn} onClick={() => onChange(offset - LYRIC_OFFSET_STEP)} aria-label="Show lyrics earlier" title="Lyrics earlier">
        <ChevronsLeft className="size-4" />
      </button>
      <button
        type="button"
        className="min-w-12 rounded-full px-1.5 py-1 text-center font-mono text-[11px] text-white/70 transition-colors hover:bg-white/15 hover:text-white"
        onClick={() => onChange(0)}
        aria-label={`Lyrics timing ${formatLyricOffset(offset)}. Reset`}
        title="Lyrics timing (click to reset)"
      >
        {formatLyricOffset(offset)}
      </button>
      <button type="button" className={btn} onClick={() => onChange(offset + LYRIC_OFFSET_STEP)} aria-label="Show lyrics later" title="Lyrics later">
        <ChevronsRight className="size-4" />
      </button>
    </div>
  )
}

function useLyricWindow(title: string, duration: number, position: number, enabled: boolean, clock?: LyricClock) {
  const state = useLyrics(title, duration, enabled)
  const index = useLyricIndex(state.status === "synced" ? state.lines : null, clock, position)
  return { state, index }
}

// Big white synced lyric lines laid over the video, like a phone's lyrics-on-canvas view.
export function CoverLyrics({ title, duration, position, clock, offset = 0, onOffset }: { title: string; duration: number; position: number; clock?: LyricClock; offset?: number; onOffset?: (seconds: number) => void }) {
  const { state, index } = useLyricWindow(title, duration, position, true, clock)
  // Only tracks that actually have synced lyrics get an overlay; otherwise stay clean.
  if (state.status !== "synced") return null
  const cur = index >= 0 ? state.lines[index]?.text : ""
  const next = state.lines[index + 1]?.text
  return (
    <div className="group/lyrics w-full space-y-1" aria-label="Lyrics">
      <div className="space-y-1 drop-shadow-lg">
        <p className="text-2xl leading-tight font-bold text-white">{cur || " "}</p>
        {next && <p className="text-base leading-snug font-semibold text-white/50">{next}</p>}
      </div>
      {onOffset && (
        // Hidden until the lyrics are hovered or the control is focused, to keep the video clean.
        <LyricOffsetControl
          offset={offset}
          onChange={onOffset}
          // No backdrop blur: it sits over the playing video and would re-blur it every frame.
          className="w-fit rounded-full bg-black/55 opacity-0 transition-opacity group-hover/lyrics:opacity-100 focus-within:opacity-100"
        />
      )}
    </div>
  )
}

export interface IslandProps extends ArtProps {
  duration: number
  position: number
  clock?: LyricClock
  lyricOffset?: number
  onLyricOffset?: (seconds: number) => void
  disabled: boolean
  onPrevious: () => void
  onToggle: () => void
  onNext: () => void
  onSeek: (seconds: number) => void
  onSearch: () => void
  onStyle: () => void
  styleLabel: string
  volume: number
  onVolume: (percent: number) => void
  lyricsOnly: boolean
  onLyricsOnly: (on: boolean) => void
}

const clock = (t: number) => splitClock(Math.max(0, Math.floor(t))).join(":")


// Shape of the top bar's glass: a 20px concave corner on each side where it meets the page edge,
// the bar between them, and 24px rounded bottom corners (matching rounded-b-3xl).
const NOTCH_LAYERS: [string, string, string][] = [
  ["radial-gradient(circle at 0 100%, transparent 19.5px, #000 20px)", "0 0", "20px 20px"],
  ["radial-gradient(circle at 100% 100%, transparent 19.5px, #000 20px)", "100% 0", "20px 20px"],
  ["linear-gradient(#000, #000)", "20px 0", "calc(100% - 40px) calc(100% - 24px)"],
  ["linear-gradient(#000, #000)", "44px 100%", "calc(100% - 88px) 24px"],
  ["radial-gradient(circle at 100% 0, #000 23.5px, transparent 24px)", "20px 100%", "24px 24px"],
  ["radial-gradient(circle at 0 0, #000 23.5px, transparent 24px)", "calc(100% - 20px) 100%", "24px 24px"],
]
const NOTCH_MASK: React.CSSProperties = {
  maskImage: NOTCH_LAYERS.map(l => l[0]).join(", "),
  maskPosition: NOTCH_LAYERS.map(l => l[1]).join(", "),
  maskSize: NOTCH_LAYERS.map(l => l[2]).join(", "),
  maskRepeat: "no-repeat",
}

/**
 * The top bar: the whole player lives in one notch on the top edge. Collapsed it
 * is one line (cover tile, play bars, the lyric being sung). Hover, keyboard focus
 * or a click expands it into the control surface (title, seek bar, previous /
 * play-pause / next, search, style); the expand button makes it large: cover on
 * top and only the line being sung below. The real YouTube player stays hidden.
 */
export function SongIsland({ title, cover, playing, duration, position, clock: lyricClock, lyricOffset = 0, onLyricOffset, disabled, onPrevious, onToggle, onNext, onSeek, onSearch, onStyle, styleLabel, volume, onVolume, lyricsOnly, onLyricsOnly }: IslandProps) {
  const { state, index } = useLyricWindow(title, duration, position, true, lyricClock)
  const [hover, setHover] = useState(false)
  const [focused, setFocused] = useState(false)
  const [pinned, setPinned] = useState(false)
  const [scrub, setScrub] = useState<number | null>(null)
  const [large, setLarge] = useState(false)
  const open = hover || focused || pinned || large
  const lines = state.status === "synced" ? state.lines : []
  const line = index >= 0 && index < lines.length ? lines[index].text : ""
  const shown = scrub ?? position
  const timing = state.status === "synced" && onLyricOffset ? <LyricOffsetControl offset={lyricOffset} onChange={onLyricOffset} /> : null
  const iconBtn = "flex size-9 items-center justify-center rounded-full text-white transition-colors hover:bg-white/15 disabled:opacity-40"
  const smallBtn = "flex size-7 items-center justify-center rounded-full text-white/70 transition-colors hover:bg-white/15 hover:text-white"

  const seek = (
    <>
      <input
        type="range"
        min={0}
        max={Math.max(1, Math.floor(duration))}
        step={1}
        value={Math.min(shown, Math.max(1, Math.floor(duration)))}
        disabled={disabled || duration <= 0}
        aria-label="Seek"
        className="h-1 w-full cursor-pointer accent-white"
        onChange={e => setScrub(Number(e.target.value))}
        onPointerUp={() => { if (scrub !== null) { onSeek(scrub); setScrub(null) } }}
        onKeyUp={() => { if (scrub !== null) { onSeek(scrub); setScrub(null) } }}
      />
      <div className="flex justify-between font-mono text-[11px] text-white/60">
        <span>{clock(shown)}</span>
        <span>{duration > 0 ? "-" + clock(duration - shown) : "—"}</span>
      </div>
    </>
  )
  const transport = (
    <div className="flex items-center justify-center gap-2">
      <button type="button" className={iconBtn} disabled={disabled} onClick={onPrevious} aria-label="Previous track">
        <SkipBack className="size-5" />
      </button>
      <button type="button" className={iconBtn} disabled={disabled} onClick={onToggle} aria-label={playing ? "Pause" : "Play"}>
        {playing ? <Pause className="size-5" /> : <Play className="size-5" />}
      </button>
      <button type="button" className={iconBtn} disabled={disabled} onClick={onNext} aria-label="Next track">
        <SkipForward className="size-5" />
      </button>
    </div>
  )
  const lastVolume = useRef(50)
  const VolIcon = volume <= 0 ? VolumeX : volume < 50 ? Volume1 : Volume2
  const volumeRow = (
    <div className="flex items-center gap-2 pt-1">
      <button
        type="button"
        className={smallBtn}
        aria-label={volume <= 0 ? "Unmute" : "Mute"}
        title={volume <= 0 ? "Unmute" : "Mute"}
        onClick={() => {
          if (volume > 0) {
            lastVolume.current = volume
            onVolume(0)
          } else onVolume(lastVolume.current || 50)
        }}
      >
        <VolIcon className="size-4" />
      </button>
      <input
        type="range"
        min={0}
        max={100}
        step={5}
        value={volume}
        aria-label="Volume"
        className="h-1 min-w-0 flex-1 cursor-pointer accent-white"
        onChange={e => onVolume(Number(e.target.value))}
      />
      <span className="w-8 text-right font-mono text-[11px] text-white/60">{volume}</span>
    </div>
  )
  // The line being sung (fades to the next one) with the next couple of lines dimmed below it,
  // like the Cover card, so you can see what is coming.
  const current = (cls: string, nextCls = "text-base leading-snug font-semibold text-white/45") =>
    state.status === "synced" ? (
      <div className="min-w-0 space-y-1">
        <AnimatePresence mode="wait" initial={false}>
          <motion.p
            key={index}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className={cls}
          >
            {line || "♪"}
          </motion.p>
        </AnimatePresence>
        {[1, 2].map(n => {
          const text = lines[index + n]?.text
          return text ? (
            <p key={n} className={`line-clamp-1 ${nextCls}${n === 2 ? " opacity-60" : ""}`}>{text}</p>
          ) : null
        })}
      </div>
    ) : (
      <p className="text-xs text-white/50">{state.status === "loading" ? "Looking for lyrics…" : "No synced lyrics for this track"}</p>
    )

  // Lyrics only: no notch at all, just the line being sung floating on the page. The small
  // buttons appear on hover or focus and bring the bar back.
  if (lyricsOnly) {
    return (
      <div className="group fixed top-6 left-1/2 z-30 w-[min(92vw,56rem)] -translate-x-1/2 pb-10 text-center">
        <div className="drop-shadow-[0_2px_14px_rgba(0,0,0,0.75)]">
          {current("text-4xl leading-tight font-bold text-white", "text-xl leading-snug font-semibold text-white/50")}
        </div>
        <div className="absolute bottom-0 left-1/2 flex -translate-x-1/2 gap-1 rounded-full bg-black/60 p-1 opacity-0 backdrop-blur-md transition-opacity focus-within:opacity-100 group-hover:opacity-100">
          {timing}
          <button type="button" className={smallBtn} onClick={() => onLyricsOnly(false)} aria-label="Show the player bar" title="Show the player bar">
            <Mic2 className="size-4" />
          </button>
          <button type="button" className={smallBtn} onClick={onSearch} aria-label="Search YouTube" title="Search YouTube">
            <Search className="size-4" />
          </button>
          <button type="button" className={smallBtn} onClick={onStyle} aria-label={`Style: ${styleLabel} (click to change)`} title={`Style: ${styleLabel}`}>
            <Palette className="size-4" />
          </button>
        </div>
      </div>
    )
  }

  return (
    <div
      className="fixed top-0 left-1/2 z-30 -translate-x-1/2"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={e => { if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false) }}
    >
      {/* One glass layer for the whole notch: the bar plus its two concave top corners, cut to
          shape by a mask, so the corners can never differ in tone from the bar. */}
      <div className="pointer-events-none absolute inset-y-0 -inset-x-5 bg-black/35 backdrop-blur-2xl" style={NOTCH_MASK} aria-hidden />
      <div className={`${large ? "w-[min(92vw,26rem)]" : "w-[min(92vw,44rem)]"} relative overflow-hidden rounded-b-3xl text-white transition-[width] duration-300`}>
        {!large && (
          <button
            type="button"
            className="flex h-16 w-full items-center gap-4 px-4 text-left"
            aria-expanded={open}
            aria-label={open ? "Collapse song island" : "Expand song island"}
            onClick={() => setPinned(p => !p)}
          >
            <span className="relative size-10 shrink-0 overflow-hidden rounded-xl bg-linear-to-br from-violet-500 to-pink-500">
              {cover && <Image src={cover} alt="" fill sizes="40px" unoptimized className="object-cover" />}
            </span>
            <PlayBars playing={playing} />
            <span className="min-w-0 flex-1 truncate text-lg leading-none font-bold">{title || "♪"}</span>
          </button>
        )}
        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              className="overflow-hidden"
            >
              <div className="px-4 pb-4">
                <div className="flex justify-end gap-1 pb-1">
                  {timing && <div className="mr-auto">{timing}</div>}
                  <button type="button" className={smallBtn} onClick={() => onLyricsOnly(true)} aria-label="Show only lyrics" title="Show only lyrics (floating on the page)">
                    <Mic2 className="size-4" />
                  </button>
                  <button type="button" className={smallBtn} onClick={onSearch} aria-label="Search YouTube" title="Search YouTube">
                    <Search className="size-4" />
                  </button>
                  <button type="button" className={smallBtn} onClick={onStyle} aria-label={`Style: ${styleLabel} (click to change)`} title={`Style: ${styleLabel}`}>
                    <Palette className="size-4" />
                  </button>
                  <button
                    type="button"
                    className={smallBtn}
                    onClick={() => setLarge(l => !l)}
                    aria-label={large ? "Make smaller" : "Make larger"}
                    title={large ? "Make smaller" : "Make larger"}
                  >
                    {large ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
                  </button>
                </div>
                {large ? (
                  <div className="space-y-3">
                    <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-linear-to-br from-violet-500 to-pink-500">
                      {cover && <Image src={cover} alt="" fill sizes="26rem" unoptimized className="object-cover" />}
                    </div>
                    <p className="truncate text-sm font-semibold" title={title}>{title || "Loading…"}</p>
                    <div className="flex min-h-28 items-center">{current("text-2xl leading-tight font-bold")}</div>
                    <div className="space-y-2">{seek}</div>
                    {transport}
                    {volumeRow}
                  </div>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="min-w-0 space-y-2">
                      {seek}
                      {transport}
                      {volumeRow}
                    </div>
                    <div className="flex min-w-0 flex-col justify-center border-white/15 sm:border-l sm:pl-4">
                      {current("line-clamp-2 text-xl leading-snug font-bold")}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
