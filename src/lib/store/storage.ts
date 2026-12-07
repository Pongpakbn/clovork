import { z } from "zod"
import { deleteMediaDatabase } from "@/lib/media-blob-store"

// Every key this app owns starts with this prefix.
export const KEY_PREFIX = "clovork_"

// localStorage key registry — the single home of every `clovork_*` key so the
// prefix convention and cross-module migrations stay in one place.
export const KEYS = {
  settings: "clovork_settings",
  customBackground: "clovork_custom_background",
  timerState: "clovork_timer_state",
  completionClaim: "clovork_completion_claim",
  completedSessions: "clovork_completed_sessions",
  skippedSessions: "clovork_skipped_sessions",
  onboarded: "clovork_onboarded",
  displayStyle: "clovork_display_style",
  muted: "clovork_muted",
  lastActiveDay: "clovork_last_active_day",
  bgExtracted: "clovork_bg_extracted",
  storageMigrated: "clovork_storage_migrated",
  // Per-video lyric timing nudges (seconds), set from the player's lyric timing buttons.
  lyricOffsets: "clovork_lyric_offsets",
} as const

/**
 * Read + zod-validate a JSON value from localStorage.
 * On any parse/validation failure the corrupt key is cleared and `fallback`
 * is returned — same defensive behaviour as `src/lib/timer-persistence.ts`.
 */
export function loadJSON<T>(key: string, schema: z.ZodType<T, unknown>, fallback: T): T {
  if (typeof window === "undefined") return fallback
  try {
    const raw = localStorage.getItem(key)
    if (raw == null) return fallback
    const parsed = JSON.parse(raw)
    const result = schema.safeParse(parsed)
    if (!result.success) {
      localStorage.removeItem(key)
      return fallback
    }
    return result.data
  } catch {
    try {
      localStorage.removeItem(key)
    } catch {}
    return fallback
  }
}

/** Persist a JSON value. Returns false when the write fails (quota, etc.). */
export function saveJSON(key: string, value: unknown): boolean {
  if (typeof window === "undefined") return false
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

// ---------------------------------------------------------------------------
// Custom background media — uploaded images/videos are stored as data URLs
// that can be ~2 MB, so they live in their OWN key rather than inside the
// settings blob. That keeps every routine settings write small and cheap.
// ---------------------------------------------------------------------------

const backgroundSchema = z.string()

/** The stored data-URL background, or "" when none exists. */
export function getCustomBackgroundData(): string {
  return loadJSON(KEYS.customBackground, backgroundSchema, "")
}

/** Store a data-URL background. Throws on quota failure. */
export function setCustomBackgroundData(dataUrl: string): void {
  if (!saveJSON(KEYS.customBackground, dataUrl)) {
    throw new Error("Couldn't save the image — browser storage is full.")
  }
}

export function clearCustomBackgroundData(): void {
  if (typeof window === "undefined") return
  try {
    localStorage.removeItem(KEYS.customBackground)
  } catch {}
}

/**
 * Factory reset: remove every clovork_* key. The caller reloads afterward so
 * the app boots back into its first-run state. Keys this app doesn't own are
 * left untouched.
 *
 * Sweeps by prefix rather than iterating the KEYS registry: one-off migration
 * flags have drifted outside the registry before, and a factory reset must
 * catch every clovork_* key regardless.
 */
export function clearAllClovorkData(): void {
  if (typeof window === "undefined") return
  deleteMediaDatabase()
  try {
    // Enumerate through the Storage API (length/key) rather than
    // Object.keys: the latter can miss items when the storage object
    // carries own properties (e.g. a monkey-patched setItem). The registry
    // union covers anything enumeration fails to surface, and the prefix
    // filter catches keys that drifted outside KEYS.
    const targets = new Set<string>(Object.values(KEYS))
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k) targets.add(k)
    }
    for (const key of targets) {
      if (key.startsWith(KEY_PREFIX)) {
        try { localStorage.removeItem(key) } catch {}
      }
    }
  } catch {}
}
