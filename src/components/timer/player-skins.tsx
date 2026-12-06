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

const HUB_TEETH = [0, 60, 120, 180, 240, 300]

function Hub({ cx, cy, playing }: { cx: number; cy: number; playing: boolean }) {
  return (
    <g style={{ transformOrigin: `${cx}px ${cy}px`, transformBox: "view-box", ...spin(playing, 2.2) }}>
      <circle cx={cx} cy={cy} r={13} fill="#efe9da" stroke="#9a9384" strokeWidth="1.2" />
      {HUB_TEETH.map(a => (
        <rect key={a} x={cx - 1.6} y={cy - 12} width={3.2} height={6.5} rx={0.8} fill="#2b2723" transform={`rotate(${a} ${cx} ${cy})`} />
      ))}
      <circle cx={cx} cy={cy} r={4.2} fill="#2b2723" />
    </g>
  )
}

/** A compact cassette: paper label with the title, reels that wind, gloss on the window. */
export function CassetteArt({ title, playing, progress }: ArtProps) {
  // Tape moves from the left pack to the right one as the track plays.
  const left = 27 - 11 * progress
  const right = 16 + 11 * progress
  return (
    <div className="relative mx-3 mb-2 aspect-320/204 select-none" role="img" aria-label="Cassette tape">
      <svg viewBox="0 0 320 204" className="absolute inset-0 h-full w-full drop-shadow-lg">
        <defs>
          <linearGradient id="cs-body" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ece7da" />
            <stop offset="1" stopColor="#c9c2b0" />
          </linearGradient>
          <linearGradient id="cs-gloss" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0.32" />
            <stop offset="0.5" stopColor="#fff" stopOpacity="0.04" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="316" height="200" rx="14" fill="url(#cs-body)" stroke="#8d8576" strokeWidth="2" />
        {[[16, 16], [304, 16], [16, 188], [304, 188]].map(([x, y]) => (
          <g key={`${x}-${y}`}>
            <circle cx={x} cy={y} r={5} fill="#b8b1a2" stroke="#7a7366" strokeWidth="1" />
            <path d={`M${x - 3} ${y} H${x + 3}`} stroke="#7a7366" strokeWidth="1.2" />
          </g>
        ))}
        {/* paper label */}
        <rect x="24" y="24" width="272" height="84" rx="6" fill="#f7f2e4" stroke="#c9c1ac" />
        <rect x="24" y="24" width="272" height="18" rx="6" fill="#e8702a" />
        <rect x="24" y="36" width="272" height="6" fill="#e8702a" />
        <text x="34" y="38" fontSize="11" fontWeight="700" fill="#fff" fontFamily="ui-monospace, monospace">A</text>
        <text x="286" y="38" fontSize="9" textAnchor="end" fill="#fff" fontFamily="ui-monospace, monospace">C-60 · NORMAL</text>
        {[62, 76, 90].map(y => (
          <line key={y} x1="34" x2="286" y1={y} y2={y} stroke="#b9c6d6" strokeWidth="0.8" />
        ))}
        {/* reel window */}
        <rect x="56" y="92" width="208" height="64" rx="32" fill="#25221f" stroke="#6d675b" strokeWidth="1.5" />
        <circle cx="112" cy="124" r={left} fill="#4a3426" stroke="#2f2018" strokeWidth="1" />
        <circle cx="208" cy="124" r={right} fill="#4a3426" stroke="#2f2018" strokeWidth="1" />
        <Hub cx={112} cy={124} playing={playing} />
        <Hub cx={208} cy={124} playing={playing} />
        <rect x="56" y="92" width="208" height="64" rx="32" fill="url(#cs-gloss)" />
        {/* lower trapezoid with the head openings */}
        <path d="M72 202 L88 164 L232 164 L248 202 Z" fill="#bdb6a4" stroke="#8d8576" strokeWidth="1.5" />
        <circle cx="112" cy="186" r="6" fill="#8a8373" />
        <circle cx="208" cy="186" r="6" fill="#8a8373" />
        <rect x="150" y="178" width="20" height="10" rx="2" fill="#8a8373" />
      </svg>
      <div className="pointer-events-none absolute top-[33%] right-[10%] left-[10%] flex h-[16%] items-center">
        <span className="line-clamp-1 w-full font-serif text-[13px] leading-none text-[#1f3a5f] italic">{title || "Side A"}</span>
      </div>
    </div>
  )
}

/** A turntable seen from above: plinth, platter, spinning record, a tonearm that swings in. */
export function VinylArt({ cover, playing, progress }: ArtProps) {
  // Rest position is off the record; playing, the arm drifts inward with progress.
  const armAngle = playing ? 2 + 10 * progress : -33
  return (
    <div className="relative mx-3 mb-2 aspect-320/230 select-none" role="img" aria-label="Vinyl record on a turntable">
      <svg viewBox="0 0 320 230" className="absolute inset-0 h-full w-full drop-shadow-lg">
        <defs>
          <linearGradient id="vn-wood" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#8a5632" />
            <stop offset="1" stopColor="#5a341d" />
          </linearGradient>
          <linearGradient id="vn-deck" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2a2a2f" />
            <stop offset="1" stopColor="#18181b" />
          </linearGradient>
          <radialGradient id="vn-platter" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0.9" stopColor="#3a3a40" />
            <stop offset="1" stopColor="#8a8a92" />
          </radialGradient>
        </defs>
        <rect x="2" y="2" width="316" height="226" rx="16" fill="url(#vn-wood)" stroke="#3a2112" strokeWidth="2" />
        <rect x="9" y="9" width="302" height="212" rx="11" fill="url(#vn-deck)" />
        <circle cx="130" cy="118" r="102" fill="url(#vn-platter)" />
        {/* controls */}
        <circle cx="288" cy="196" r="9" fill="#c0392b" stroke="#7b241c" strokeWidth="1.5" />
        <circle cx="262" cy="200" r="5" fill="#3a3a40" stroke="#888" />
        <circle cx="288" cy="196" r="2.5" fill={playing ? "#ffd3cf" : "#7b241c"} />
        {/* tonearm */}
        <g
          style={{
            transformOrigin: "284px 40px",
            transformBox: "view-box",
            transform: `rotate(${armAngle}deg)`,
            transition: "transform 0.8s ease-in-out",
          }}
        >
          <path d="M284 40 L170 185" stroke="#cfd0d6" strokeWidth="5" strokeLinecap="round" fill="none" />
          <path d="M284 40 L170 185" stroke="#fff" strokeOpacity="0.5" strokeWidth="1.5" strokeLinecap="round" fill="none" />
          <circle cx="305" cy="13" r="9" fill="#8d8d95" stroke="#55555c" />
          <rect x="160" y="178" width="18" height="12" rx="2.5" fill="#2c2c30" stroke="#999" transform="rotate(-38 169 184)" />
        </g>
        <circle cx="284" cy="40" r="15" fill="#b9b9bf" stroke="#6b6b72" strokeWidth="1.5" />
        <circle cx="284" cy="40" r="6" fill="#55555c" />
      </svg>
      {/* the record spins in HTML so the cover label can be a real image */}
      <div
        className="absolute rounded-full shadow-lg"
        style={{
          left: "11.25%",
          top: "10.4%",
          width: "58.75%",
          aspectRatio: "1",
          background:
            "repeating-radial-gradient(circle at center, #0c0c0d 0 1.5px, #19191b 1.5px 3px), conic-gradient(from 30deg, transparent 0 35%, rgba(255,255,255,.16) 50%, transparent 65% 85%, rgba(255,255,255,.1) 92%, transparent)",
          backgroundBlendMode: "overlay",
          ...spin(playing, 3.6),
        }}
      >
        <div className="absolute top-1/2 left-1/2 size-[36%] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full bg-muted ring-2 ring-black/40">
          {cover && <Image src={cover} alt="" fill sizes="80px" unoptimized className="object-cover" />}
        </div>
        <div className="absolute top-1/2 left-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-zinc-300 ring-1 ring-black/50" />
      </div>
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
