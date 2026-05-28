import { NextResponse } from "next/server"
import { auth } from "@/server/auth/auth"

export default auth((_req) => {
  return NextResponse.next()
})

export const config = {
  matcher: [
    "/timer/:path*",
    "/stats/:path*",
    "/settings/:path*",
  ],
}
