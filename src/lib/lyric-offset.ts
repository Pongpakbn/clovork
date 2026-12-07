import { z } from "zod"
import { KEYS } from "@/lib/store/storage"

// Per-video lyric timing nudges. Some uploads are a different cut from the recording LRCLIB timed
// (a music video with a longer intro, a fan-timed file), so the whole song can sit early or late;
// the user nudges it once and the video remembers. Stored as { videoId: seconds } where a negative
// value shows lyrics earlier and a positive one later.

export const LYRIC_OFFSET_STEP = 0.25
export const LYRIC_OFFSET_LIMIT = 10
// Oldest entries are dropped past this many videos so the map cannot grow without bound.
const MAX_VIDEOS = 200

const schema = z.record(z.string(), z.number().finite())
type Offsets = Record<string, number>

const EMPTY: Offsets = {}
const listeners = new Set<() => void>()
let cachedRaw: string | null | undefined
let cached: Offsets = EMPTY

/** Current offsets map; the same object is returned until the stored value changes. */
export function getLyricOffsets(): Offsets {
  if (typeof window === "undefined") return EMPTY
  let raw: string | null = null
  try {
    raw = localStorage.getItem(KEYS.lyricOffsets)
  } catch {
    return EMPTY
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw
    try {
      const parsed = schema.safeParse(raw ? JSON.parse(raw) : {})
      cached = parsed.success ? parsed.data : EMPTY
    } catch {
      cached = EMPTY
    }
  }
  return cached
}

export function getServerLyricOffsets(): Offsets {
  return EMPTY
}

export function subscribeLyricOffsets(onChange: () => void): () => void {
  listeners.add(onChange)
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEYS.lyricOffsets) onChange()
  }
  window.addEventListener("storage", onStorage)
  return () => {
    listeners.delete(onChange)
    window.removeEventListener("storage", onStorage)
  }
}

/** Save a video's offset (clamped to ±LYRIC_OFFSET_LIMIT, rounded to 0.01s); 0 removes it. */
export function setLyricOffset(videoId: string, seconds: number): void {
  const value = Math.round(Math.min(LYRIC_OFFSET_LIMIT, Math.max(-LYRIC_OFFSET_LIMIT, seconds)) * 100) / 100
  const next: Offsets = { ...getLyricOffsets() }
  delete next[videoId] // re-insert last so it counts as the most recent
  if (value !== 0) next[videoId] = value
  const ids = Object.keys(next)
  for (const id of ids.slice(0, Math.max(0, ids.length - MAX_VIDEOS))) delete next[id]
  try {
    if (Object.keys(next).length === 0) localStorage.removeItem(KEYS.lyricOffsets)
    else localStorage.setItem(KEYS.lyricOffsets, JSON.stringify(next))
  } catch {
    return // storage full or blocked: keep the current timing
  }
  listeners.forEach(l => l())
}

/** "−0.50s" / "+1.25s" / "0s" for the timing control. */
export function formatLyricOffset(seconds: number): string {
  if (seconds === 0) return "0s"
  return `${seconds > 0 ? "+" : "−"}${Math.abs(seconds).toFixed(2)}s`
}
