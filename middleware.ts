import { NextResponse } from "next/server"
import { auth } from "@/server/auth/auth"

const PROTECTED_PATHS = ["/stats", "/settings", "/calendar"]
const AUTH_PATHS = ["/login", "/register"]

function isSafeRedirect(path: string): boolean {
  return path.startsWith("/") && !path.startsWith("//")
}

export default auth((req) => {
  const { pathname } = req.nextUrl
  const isAuthenticated = !!req.auth

  const isProtected = PROTECTED_PATHS.some(p => pathname.startsWith(p))
  const isAuthPath = AUTH_PATHS.some(p => pathname.startsWith(p))

  if (isProtected && !isAuthenticated) {
    const loginUrl = new URL("/login", req.url)
    loginUrl.searchParams.set("redirect", pathname)
    return NextResponse.redirect(loginUrl)
  }

  if (isAuthPath && isAuthenticated) {
    const redirect = req.nextUrl.searchParams.get("redirect")
    const safeRedirect = redirect && isSafeRedirect(redirect) ? redirect : "/timer"
    return NextResponse.redirect(new URL(safeRedirect, req.url))
  }

  return NextResponse.next()
})

export const config = {
  matcher: [
    "/timer/:path*",
    "/stats/:path*",
    "/settings/:path*",
    "/login/:path*",
    "/register/:path*",
  ],
}
