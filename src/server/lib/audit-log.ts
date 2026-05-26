type AuditEvent = "ownership_fail" | "rate_limit_hit" | "auth_failure"

type LogLevel = "warn" | "error"

const EVENT_LEVELS: Record<AuditEvent, LogLevel> = {
  ownership_fail: "warn",
  rate_limit_hit: "warn",
  auth_failure: "error",
}

// Fields that may contain secrets — always redact
const SECRET_KEYS = new Set(["password", "token", "secret", "authorization", "cookie", "sessionId", "apiKey", "accessToken", "refreshToken"])

function redactValue(key: string, value: unknown): unknown {
  if (value === undefined) return undefined
  const lowerKey = key.toLowerCase()
  for (const secret of SECRET_KEYS) {
    if (lowerKey.includes(secret.toLowerCase())) return "[REDACTED]"
  }
  // Stringify arrays/objects to avoid leaking nested secrets
  if (typeof value === "object" && value !== null) return JSON.stringify(value)
  return value
}

export function auditLog(event: AuditEvent, details: Record<string, unknown>) {
  const entry: Record<string, unknown> = {
    timestamp: new Date().toISOString(),
    level: EVENT_LEVELS[event],
    event,
  }
  for (const [key, value] of Object.entries(details)) {
    const redacted = redactValue(key, value)
    if (redacted !== undefined) entry[key] = redacted
  }
  const level = EVENT_LEVELS[event]
  if (level === "error") {
    console.error(JSON.stringify(entry))
  } else {
    console.warn(JSON.stringify(entry))
  }
}
