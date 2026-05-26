import { rateLimit, type RateLimitResult } from "./rate-limit"

export const POLICIES = {
  // Auth (IP-based)
  AUTH_REGISTER:    { limit: 3,  windowMs: 60_000 },

  // Read endpoints — generous limits, prevent scraping
  SESSION_READ:     { limit: 60, windowMs: 60_000 },
  TASK_READ:        { limit: 60, windowMs: 60_000 },
  STATS_READ:       { limit: 30, windowMs: 60_000 },
  DATA_READ:        { limit: 10, windowMs: 60_000 },

  // Write/mutation endpoints — tighter, prevent abuse
  SESSION_WRITE:    { limit: 30, windowMs: 60_000 },
  TASK_WRITE:       { limit: 30, windowMs: 60_000 },
  COLUMN_WRITE:     { limit: 20, windowMs: 60_000 },
  TAG_WRITE:        { limit: 20, windowMs: 10_000 },
  DATA_IMPORT:      { limit: 3,  windowMs: 60_000 },
  SETTINGS_WRITE:   { limit: 20, windowMs: 60_000 },
  ACHIEVEMENT_CHECK:{ limit: 10, windowMs: 60_000 },
} as const

export function checkRateLimit(
  policy: { limit: number; windowMs: number },
  key: string,
): RateLimitResult {
  return rateLimit(key, policy.limit, policy.windowMs)
}
