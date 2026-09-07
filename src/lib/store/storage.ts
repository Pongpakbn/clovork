import { z } from "zod"

// localStorage key registry — the single home of every `clovork_*` key so the
// prefix convention and cross-module migrations stay in one place.
export const KEYS = {
  settings: "clovork_settings",
  customBackground: "clovork_custom_background",
  timerState: "clovork_timer_state",
  completedSessions: "clovork_completed_sessions",
  onboarded: "clovork_onboarded",
  displayStyle: "clovork_display_style",
  muted: "clovork_muted",
  storageMigrated: "clovork_storage_migrated",
} as const

/**
 * Read + zod-validate a JSON value from localStorage.
 * On any parse/validation failure the corrupt key is cleared and `fallback`
 * is returned — same defensive behaviour as `src/lib/timer-persistence.ts`.
 */
export function loadJSON<T>(key: string, schema: z.ZodType<T, z.ZodTypeDef, unknown>, fallback: T): T {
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
