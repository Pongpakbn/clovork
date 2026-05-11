import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"
import { verifyToken } from "@/server/auth/jwt"

const PROTECTED_PATHS = ["/timer", "/board", "/stats", "/settings", "/garden", "/calendar"]
const AUTH_PATHS = ["/login", "/register"]

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  const token = request.cookies.get("auth_token")?.value
  const payload = token ? verifyToken(token) : null
  const isAuthenticated = !!payload

  const isProtected = PROTECTED_PATHS.some(p => pathname.startsWith(p))
  const isAuthPath = AUTH_PATHS.some(p => pathname.startsWith(p))

  if (isProtected && !isAuthenticated) {
    const loginUrl = new URL("/login", request.url)
    loginUrl.searchParams.set("redirect", pathname)
    return NextResponse.redirect(loginUrl)
  }

  if (isAuthPath && isAuthenticated) {
    return NextResponse.redirect(new URL("/timer", request.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    "/timer/:path*",
    "/board/:path*",
    "/stats/:path*",
    "/settings/:path*",
    "/garden/:path*",
    "/login/:path*",
    "/register/:path*",
  ],
}
