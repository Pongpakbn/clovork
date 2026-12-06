"use client"

import { useEffect, useRef, useState } from "react"
import Image from "next/image"
import { AnimatePresence, motion } from "framer-motion"
import { Disc3, Pause, Play, SkipBack, SkipForward } from "lucide-react"
import { splitClock } from "@/lib/utils"
import { activeLyricIndex, parseLrc, type LyricLine } from "@/lib/lyrics"
import type { PlayerSkin } from "@/lib/store/types"

// Artwork for the now-playing card. These are decoration only: the real
// YouTube player stays mounted, visible and unobstructed in the card's own
// slot below them (YouTube's embed policy asks for that), and the transport
// controls stay the card's.

export const SKIN_LABELS: Record<PlayerSkin, string> = {
  classic: "Classic",
  cassette: "Cassette",
  vinyl: "Vinyl",
  spotify: "Cover",
  island: "Island",
}

interface ArtProps {
  title: string
  cover: string | null
  playing: boolean
  progress: number // 0..1
  duration?: number
  position?: number
}

const spin = (playing: boolean, seconds: number) => ({
  animation: `clovork-spin ${seconds}s linear infinite`,
  animationPlayState: playing ? "running" : "paused",
})

function Reel({ cx, cy, r, playing }: { cx: number; cy: number; r: number; playing: boolean }) {
  return (
    <g style={{ transformOrigin: `${cx}px ${cy}px`, transformBox: "view-box", ...spin(playing, 2.4) }}>
      <circle cx={cx} cy={cy} r={r} className="fill-foreground/80" />
      <circle cx={cx} cy={cy} r={11} className="fill-background" />
      {[0, 60, 120, 180, 240, 300].map(a => (
        <rect
          key={a}
          x={cx - 1.5}
          y={cy - 11}
          width={3}
          height={6}
          className="fill-foreground/70"
          transform={`rotate(${a} ${cx} ${cy})`}
        />
      ))}
    </g>
  )
}

export function CassetteArt({ title, playing, progress }: ArtProps) {
  // Tape moves from the left reel to the right one as the track plays.
  const left = 24 - 10 * progress
  const right = 14 + 10 * progress
  return (
    <div className="relative mx-3 mb-2 aspect-8/5 select-none" role="img" aria-label="Cassette tape">
      <svg viewBox="0 0 240 150" className="absolute inset-0 h-full w-full">
        <rect x="2" y="2" width="236" height="146" rx="10" className="fill-muted stroke-foreground/30" strokeWidth="2" />
        <rect x="18" y="14" width="204" height="62" rx="6" className="fill-background stroke-foreground/25" strokeWidth="1.5" />
        <rect x="52" y="86" width="136" height="46" rx="8" className="fill-background stroke-foreground/30" strokeWidth="1.5" />
        <Reel cx={82} cy={109} r={left} playing={playing} />
        <Reel cx={158} cy={109} r={right} playing={playing} />
        <circle cx="12" cy="12" r="3" className="fill-foreground/30" />
        <circle cx="228" cy="12" r="3" className="fill-foreground/30" />
        <circle cx="12" cy="138" r="3" className="fill-foreground/30" />
        <circle cx="228" cy="138" r="3" className="fill-foreground/30" />
      </svg>
      <div className="absolute inset-x-[10%] top-[11%] flex h-[38%] items-center justify-center px-2 text-center">
        <span className="line-clamp-2 font-mono text-[11px] leading-tight font-semibold">{title || "Side A"}</span>
      </div>
    </div>
  )
}

export function VinylArt({ cover, playing }: ArtProps) {
  return (
    <div className="relative mx-3 mb-2 flex h-40 items-center justify-center select-none" role="img" aria-label="Vinyl record">
      <div
        className="relative aspect-square h-full rounded-full shadow-lg"
        style={{
          background:
            "repeating-radial-gradient(circle at center, #111 0 2px, #1c1c1c 2px 3px), conic-gradient(from 30deg, transparent 0 40%, rgba(255,255,255,.12) 50%, transparent 60% 90%, rgba(255,255,255,.08) 95%, transparent)",
          backgroundBlendMode: "overlay",
          ...spin(playing, 4),
        }}
      >
        <div className="absolute top-1/2 left-1/2 size-[38%] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full bg-muted">
          {cover && <Image src={cover} alt="" fill sizes="64px" unoptimized className="object-cover" />}
        </div>
        <div className="absolute top-1/2 left-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-background" />
      </div>
      {/* Tonearm: parked off the record, swings in while playing. */}
      <svg
        viewBox="0 0 60 120"
        className="absolute top-0 right-3 h-[88%]"
        style={{
          transformOrigin: "46px 12px",
          transform: `rotate(${playing ? 6 : -22}deg)`,
          transition: "transform 0.7s ease-in-out",
        }}
        aria-hidden
      >
        <circle cx="46" cy="12" r="8" className="fill-foreground/60" />
        <path d="M46 12 L20 92" className="stroke-foreground/70" strokeWidth="3" strokeLinecap="round" fill="none" />
        <rect x="12" y="88" width="14" height="20" rx="3" className="fill-foreground/80" transform="rotate(-18 19 98)" />
      </svg>
    </div>
  )
}

export function CoverArt({ cover, title, playing }: ArtProps) {
  return (
    <div className="mx-3 mb-2 flex flex-col items-center gap-2 select-none">
      <div className={`relative aspect-square w-40 overflow-hidden rounded-xl bg-muted shadow-xl transition-transform duration-500 ${playing ? "scale-100" : "scale-95"}`}>
        {cover ? (
          <Image src={cover} alt="" fill sizes="160px" unoptimized className="object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-muted-foreground">
            <Disc3 className="size-10" />
          </div>
        )}
      </div>
      <p className="line-clamp-2 w-full text-center text-sm leading-snug font-semibold">{title}</p>
    </div>
  )
}

export function SkinArt({ skin, ...props }: ArtProps & { skin: PlayerSkin }) {
  if (skin === "cassette") return <CassetteArt {...props} />
  if (skin === "vinyl") return <VinylArt {...props} />
  if (skin === "spotify") return <CoverArt {...props} />
  return null
}

// ── Lyrics ──────────────────────────────────────────────────────────────────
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

export function LyricsPanel({ title, duration, position }: { title: string; duration: number; position: number }) {
  const state = useLyrics(title, duration, true)
  const activeRef = useRef<HTMLParagraphElement | null>(null)
  const scrollerRef = useRef<HTMLDivElement | null>(null)
  const index = state.status === "synced" ? activeLyricIndex(state.lines, position) : -1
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
  // Playing: bars dance. Paused: two still, tall bars (a pause mark).
  return (
    <span className="flex h-6 items-center gap-1" aria-hidden>
      {[0, 0.3].map(d => (
        <span
          key={d}
          className="h-full w-1.5 rounded-full bg-white"
          style={{
            transformOrigin: "center",
            animation: playing ? `clovork-eq 0.8s ease-in-out ${d}s infinite alternate` : "none",
          }}
        />
      ))}
    </span>
  )
}

function useLyricWindow(title: string, duration: number, position: number, enabled: boolean) {
  const state = useLyrics(title, duration, enabled)
  if (state.status !== "synced") return { state, index: -1 }
  return { state, index: activeLyricIndex(state.lines, position) }
}

export interface IslandProps extends ArtProps {
  duration: number
  position: number
  disabled: boolean
  onPrevious: () => void
  onToggle: () => void
  onNext: () => void
  onSeek: (seconds: number) => void
}

const clock = (t: number) => splitClock(Math.max(0, Math.floor(t))).join(":")

/**
 * The Island: a notch on the top edge. Collapsed it is one line (cover tile,
 * play bars, the lyric being sung, page dots). Hover, keyboard focus or a click
 * on the line expands it into the control surface: title, seek bar, previous /
 * play-pause / next, and three lines of lyrics. The real YouTube player stays
 * in the card.
 */
export function SongIsland({ title, cover, playing, duration, position, disabled, onPrevious, onToggle, onNext, onSeek }: IslandProps) {
  const { state, index } = useLyricWindow(title, duration, position, true)
  const [hover, setHover] = useState(false)
  const [focused, setFocused] = useState(false)
  const [pinned, setPinned] = useState(false)
  const [scrub, setScrub] = useState<number | null>(null)
  const open = hover || focused || pinned
  const lines = state.status === "synced" ? state.lines : []
  const at = (i: number) => (i >= 0 && i < lines.length ? lines[i].text : "")
  const line = index >= 0 ? at(index) : ""
  const shown = scrub ?? position
  // Concave flares where the notch meets the page edge.
  const flare = "absolute top-0 size-5"
  const iconBtn = "flex size-9 items-center justify-center rounded-full text-white transition-colors hover:bg-white/15 disabled:opacity-40"

  return (
    <div
      className="fixed top-0 left-1/2 z-30 -translate-x-1/2"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={e => { if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false) }}
    >
      <div className={`${flare} -left-5`} style={{ background: "radial-gradient(circle at 0 100%, transparent 19px, #000 20px)" }} aria-hidden />
      <div className={`${flare} -right-5`} style={{ background: "radial-gradient(circle at 100% 100%, transparent 19px, #000 20px)" }} aria-hidden />
      <div className={`w-[min(92vw,44rem)] overflow-hidden rounded-b-3xl bg-black text-white shadow-lg transition-[width] duration-300`}>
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
          <span className="min-w-0 flex-1 truncate text-lg leading-none font-bold">{line || title || "\u266A"}</span>
          <span className="flex shrink-0 items-center gap-1" aria-hidden>
            {[0, 1, 2, 3, 4].map(i => (
              <span key={i} className={`size-1 rounded-full ${i === 0 ? "w-3 bg-white" : "bg-white/40"}`} />
            ))}
          </span>
        </button>
        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              className="overflow-hidden"
            >
              <div className="grid gap-4 px-4 pb-4 sm:grid-cols-2">
                <div className="min-w-0 space-y-2">
                  <p className="truncate text-sm font-semibold" title={title}>{title || "Loading…"}</p>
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
                </div>
                <div className="flex min-w-0 flex-col justify-center gap-1 border-white/15 sm:border-l sm:pl-4">
                  {state.status === "synced" ? (
                    <>
                      <p className="truncate text-xs text-white/45">{at(index - 1) || "\u00A0"}</p>
                      <p className="line-clamp-2 text-sm leading-snug font-semibold">{index >= 0 ? at(index) || "\u266A" : "\u266A"}</p>
                      <p className="truncate text-xs text-white/45">{at(index + 1) || "\u00A0"}</p>
                    </>
                  ) : (
                    <p className="text-xs text-white/50">{state.status === "loading" ? "Looking for lyrics…" : "No synced lyrics for this track"}</p>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
