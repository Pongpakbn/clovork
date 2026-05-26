interface Bucket {
  timestamps: number[]
  lastAccessed: number
}

export interface RateLimitResult {
  allowed: boolean
  remaining: number
  retryAfterMs?: number
}

export class RateLimiter {
  private buckets = new Map<string, Bucket>()
  private cleanupTimer: ReturnType<typeof setInterval> | null = null

  constructor(
    private maxBuckets = 10_000,
    private cleanupIntervalMs = 300_000,
    private staleThresholdMs = 600_000,
  ) {
    this.cleanupTimer = setInterval(() => this.evictStale(), cleanupIntervalMs)
    if (typeof globalThis.process?.on === "function") {
      globalThis.process.on("beforeExit", () => this.destroy())
    }
  }

  check(key: string, limit: number, windowMs: number): RateLimitResult {
    let bucket = this.buckets.get(key)
    if (!bucket) {
      if (this.buckets.size >= this.maxBuckets) {
        this.evictLRU()
      }
      bucket = { timestamps: [], lastAccessed: Date.now() }
      this.buckets.set(key, bucket)
    }

    bucket.lastAccessed = Date.now()
    const cutoff = Date.now() - windowMs
    bucket.timestamps = bucket.timestamps.filter(t => t > cutoff)

    if (bucket.timestamps.length >= limit) {
      const oldestInWindow = bucket.timestamps[0]
      const retryAfterMs = oldestInWindow ? Math.max(0, windowMs - (Date.now() - oldestInWindow)) : windowMs
      return { allowed: false, remaining: 0, retryAfterMs }
    }

    bucket.timestamps.push(Date.now())
    return { allowed: true, remaining: limit - bucket.timestamps.length }
  }

  private evictStale() {
    const now = Date.now()
    for (const [key, bucket] of this.buckets) {
      if (bucket.lastAccessed < now - this.staleThresholdMs) {
        this.buckets.delete(key)
      }
    }
  }

  private evictLRU() {
    let oldest: string | null = null
    let oldestTime = Infinity
    for (const [key, bucket] of this.buckets) {
      if (bucket.lastAccessed < oldestTime) {
        oldestTime = bucket.lastAccessed
        oldest = key
      }
    }
    if (oldest) this.buckets.delete(oldest)
  }

  destroy() {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer)
      this.cleanupTimer = null
    }
    this.buckets.clear()
  }
}

const globalLimiter = new RateLimiter()

export function rateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  return globalLimiter.check(key, limit, windowMs)
}

export function resetRateLimiterForTesting(): void {
  globalLimiter.destroy()
}
