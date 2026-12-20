/**
 * One-time localStorage migrations. Each is guarded by its own flag key so it
 * runs exactly once per browser.
 */
import { KEYS } from "@/lib/store/storage"

const KEY_MAP: Record<string, string> = {
  "poromodo_display_style": KEYS.displayStyle,
  "poromodo_onboarded": KEYS.onboarded,
  "poromodo_completed_sessions": KEYS.completedSessions,
  "poromodo_timer_state": KEYS.timerState,
}

/** Rename old "poromodo_*" keys → "clovork_*". */
export function migratePoromodoKeys() {
  if (typeof window === "undefined") return
  try {
    // Inside the try: with site storage blocked, merely touching
    // localStorage throws — and this runs at boot, above every error boundary.
    if (localStorage.getItem(KEYS.storageMigrated)) return
    for (const [oldKey, newKey] of Object.entries(KEY_MAP)) {
      const value = localStorage.getItem(oldKey)
      if (value !== null) {
        localStorage.setItem(newKey, value)
        localStorage.removeItem(oldKey)
      }
    }

    localStorage.setItem(KEYS.storageMigrated, "1")
  } catch {
    // Storage unavailable/throwing — leave the flag unset so the next load
    // retries, matching extractEmbeddedCustomBackground's semantics. Never
    // propagate: this runs at boot, above every error boundary.
  }
}

/**
 * Move a data-URL custom background that older versions embedded inside the
 * settings blob out to its dedicated key, so the blob goes back to being
 * small. Best-effort: any failure is retried on the next load.
 */
export function extractEmbeddedCustomBackground() {
  if (typeof window === "undefined") return
  try {
    if (localStorage.getItem(KEYS.bgExtracted)) return
    const raw = localStorage.getItem(KEYS.settings)
    if (raw) {
      const parsed: unknown = JSON.parse(raw)
      if (
        typeof parsed === "object" && parsed !== null &&
        typeof (parsed as { customBackgroundUrl?: unknown }).customBackgroundUrl === "string" &&
        (parsed as { customBackgroundUrl: string }).customBackgroundUrl.startsWith("data:")
      ) {
        const { customBackgroundUrl, ...rest } = parsed as { customBackgroundUrl: string } & Record<string, unknown>
        localStorage.setItem(KEYS.customBackground, JSON.stringify(customBackgroundUrl))
        localStorage.setItem(KEYS.settings, JSON.stringify({ ...rest, customBackgroundUrl: "" }))
      }
    }
    localStorage.setItem(KEYS.bgExtracted, "1")
  } catch {
    // Corrupt blob — leave the flag unset; getSettings will clear/normalize
    // it on first read and the next load retries the migration.
  }
}

// Keys of features that were removed. Deleted on every load (cheap, and a no-op once gone) so
// nothing left behind keeps applying: the per-video lyric timing nudge was removed once lyric
// sync was exact, and a stale nudge would otherwise shift lyrics with no control to undo it.
const RETIRED_KEYS = ["clovork_lyric_offsets"]

export function removeRetiredKeys() {
  if (typeof window === "undefined") return
  try {
    for (const key of RETIRED_KEYS) localStorage.removeItem(key)
  } catch {
    // Storage unavailable: nothing to clean up.
  }
}

/**
 * Run every one-time migration, each guarded so a throwing migration can't
 * crash the app. Callers MUST invoke this before the first storage read of the
 * session — i.e. at module scope of the root client component, not inside an
 * effect: child components mount (and read storage) before parent effects run,
 * so an effect-time migration lands after the query cache has already cached
 * pre-migration defaults (`staleTime: Infinity` would pin them all session).
 */
const BOTTOM_BAR_FLAG = "clovork_bottom_bar_skin"

/**
 * The bottom-bar player became the default layout. Browsers that already saved another skin
 * (floating card / top bar) would never see it, so switch them over once; they can pick any
 * skin again afterwards with the palette button on the player.
 */
export function adoptBottomBarSkin() {
  if (typeof window === "undefined") return
  try {
    if (localStorage.getItem(BOTTOM_BAR_FLAG)) return
    const raw = localStorage.getItem(KEYS.settings)
    if (raw) {
      const parsed: unknown = JSON.parse(raw)
      if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
        localStorage.setItem(KEYS.settings, JSON.stringify({ ...parsed, playerSkin: "dock" }))
      }
    }
    localStorage.setItem(BOTTOM_BAR_FLAG, "1")
  } catch {
    // Unreadable blob or blocked storage: retried on the next load.
  }
}

export function runBootMigrations() {
  migratePoromodoKeys()
  extractEmbeddedCustomBackground()
  removeRetiredKeys()
  adoptBottomBarSkin()
}
