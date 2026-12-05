// Proxy (Next 16 renamed middleware): every page and API route needs a Workspace session.
// Not signed in -> /auth/login (which sends the person to the Workspace sign-in page and back).
// WDS_AUTH_* not set: development stays open, production answers 503.
import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"
import { applyAuthCookies, authProxy, proxyPolicy } from "@pongpakbn/auth/next"
import type { ProjectAuthConfig } from "@pongpakbn/auth/config"
import { getAuthConfig } from "@/lib/workspace-auth"

const unavailable = () =>
  new NextResponse("Sign-in is unavailable. Try again in a moment.", { status: 503, headers: { "Cache-Control": "no-store" } })

export async function proxy(request: NextRequest) {
  let authConfig: ProjectAuthConfig | null = null
  try {
    authConfig = getAuthConfig()
  } catch {
    return unavailable() // set but invalid: never fall back to open
  }

  const mode = proxyPolicy(authConfig, process.env.NODE_ENV)
  if (mode === "open") return NextResponse.next()
  if (mode === "misconfigured" || !authConfig) return unavailable()

  const result = await authProxy(request, authConfig)
  switch (result.type) {
    case "next":
      return applyAuthCookies(NextResponse.next(), result.cookies) as NextResponse
    case "redirect":
      return applyAuthCookies(NextResponse.redirect(result.location!), result.cookies) as NextResponse
    case "deny":
      return applyAuthCookies(
        new NextResponse("This account does not have access to Clovork.", { status: 403, headers: { "Cache-Control": "no-store" } }),
        result.cookies,
      ) as NextResponse
    default:
      return unavailable()
  }
}

// Skip Next internals and the files that must load without a session (PWA manifest, service worker, icons, sounds).
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon\.ico|icon\.png|apple-icon\.png|manifest\.json|sw\.js|theme-init\.js|robots\.txt|clovork\.png|clovork-f\.webp|icons/|img/|sounds/|wds-workspace\.json).*)",
  ],
}
