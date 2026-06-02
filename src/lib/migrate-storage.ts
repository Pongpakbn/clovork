/**
 * One-time migration: rename localStorage keys from "poromodo_*" → "clovork_*"
 * Runs once, then sets a flag so it never runs again.
 */

const MIGRATION_KEY = "clovork_storage_migrated"

const KEY_MAP: Record<string, string> = {
  "poromodo-master-volume": "clovork-master-volume",
  "poromodo_display_style": "clovork_display_style",
  "poromodo_onboarded": "clovork_onboarded",
  "poromodo_daily_plan": "clovork_daily_plan",
  "poromodo_daily_plan_date": "clovork_daily_plan_date",
  "poromodo_daily_intention": "clovork_daily_intention",
  "poromodo-quote-dismissed": "clovork-quote-dismissed",
  "poromodo_guest_id": "clovork_guest_id",
  "poromodo_completed_sessions": "clovork_completed_sessions",
  "poromodo_timer_state": "clovork_timer_state",
}

export function migratePoromodoKeys() {
  if (typeof window === "undefined") return
  if (localStorage.getItem(MIGRATION_KEY)) return

  for (const [oldKey, newKey] of Object.entries(KEY_MAP)) {
    const value = localStorage.getItem(oldKey)
    if (value !== null) {
      localStorage.setItem(newKey, value)
      localStorage.removeItem(oldKey)
    }
  }

  localStorage.setItem(MIGRATION_KEY, "1")
}
