// IP-based rate limiter for auth endpoints
// Sliding window: max `limit` requests per `windowMs` milliseconds per IP

const store = new Map<string, { count: number; resetAt: number }>()

function cleanup() {
  const now = Date.now()
  for (const [key, val] of store) {
    if (now > val.resetAt) store.delete(key)
  }
}

export function rateLimit(ip: string, limit = 5, windowMs = 60_000): boolean {
  cleanup()

  const now = Date.now()

  const entry = store.get(ip)
  if (!entry || now > entry.resetAt) {
    store.set(ip, { count: 1, resetAt: now + windowMs })
    return false
  }

  if (entry.count >= limit) {
    return true
  }

  entry.count++
  return false
}

// Periodic cleanup as safety net
if (typeof setInterval !== "undefined") {
  setInterval(cleanup, 60_000)
}
