import { z } from "zod"

// localStorage key registry — keeps the `clovork_*` prefix convention.
export const KEYS = {
  columns: "clovork_columns",
  tasks: "clovork_tasks",
  sessions: "clovork_sessions",
  tags: "clovork_tags",
  taskTags: "clovork_task_tags",
  dailyStats: "clovork_daily_stats",
  achievements: "clovork_achievements",
  settings: "clovork_settings",
  userName: "clovork_user_name",
} as const

/**
 * Read + zod-validate a JSON value from localStorage.
 * On any parse/validation failure the corrupt key is cleared and `fallback`
 * is returned — same defensive behaviour as `src/lib/timer-persistence.ts`.
 */
export function loadJSON<T>(key: string, schema: z.ZodType<T>, fallback: T): T {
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

export function saveJSON(key: string, value: unknown): void {
  if (typeof window === "undefined") return
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {}
}

export function removeKey(key: string): void {
  if (typeof window === "undefined") return
  try {
    localStorage.removeItem(key)
  } catch {}
}
