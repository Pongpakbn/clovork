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
  if (localStorage.getItem(KEYS.storageMigrated)) return

  for (const [oldKey, newKey] of Object.entries(KEY_MAP)) {
    const value = localStorage.getItem(oldKey)
    if (value !== null) {
      localStorage.setItem(newKey, value)
      localStorage.removeItem(oldKey)
    }
  }

  localStorage.setItem(KEYS.storageMigrated, "1")
}

const BG_EXTRACTED_FLAG = "clovork_bg_extracted"

/**
 * Move a data-URL custom background that older versions embedded inside the
 * settings blob out to its dedicated key, so the blob goes back to being
 * small. Best-effort: any failure is retried on the next load.
 */
export function extractEmbeddedCustomBackground() {
  if (typeof window === "undefined") return
  if (localStorage.getItem(BG_EXTRACTED_FLAG)) return

  try {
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
    localStorage.setItem(BG_EXTRACTED_FLAG, "1")
  } catch {
    // Corrupt blob — leave the flag unset; getSettings will clear/normalize
    // it on first read and the next load retries the migration.
  }
}
