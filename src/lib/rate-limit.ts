// Re-export from the consolidated rate-limit module
// Kept for backward compatibility — all new code should import from @/server/lib/rate-limit
export { rateLimit, resetRateLimiterForTesting } from "@/server/lib/rate-limit"
