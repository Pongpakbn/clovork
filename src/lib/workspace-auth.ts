// Workspace sign-in (SSO): one account for every project, see @pongpakbn/auth.
// Config comes from env (WDS_AUTH_*). Not set in development = open; not set in production = 503 (fail closed).
import { defineProjectAuth, readProjectAuthEnv, type ProjectAuthConfig } from "@pongpakbn/auth/config"

export const PROJECT_ID = "clovork"

// Reachable without a session: the auth routes and the health check. Static files and the PWA files are excluded by the
// proxy matcher, so the app stays installable and the service worker keeps working.
export const PUBLIC_PATHS = ["/auth", "/api/health"] as const

/** null when WDS_AUTH_* is not set. Throws when it is set but invalid. */
export function getAuthConfig(): ProjectAuthConfig | null {
  const options = readProjectAuthEnv(process.env, PROJECT_ID)
  if (!options) return null
  return defineProjectAuth({ ...options, publicPaths: PUBLIC_PATHS })
}
