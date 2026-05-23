import { initTRPC, TRPCError } from "@trpc/server"
import type { FetchCreateContextFnOptions } from "@trpc/server/adapters/fetch"
import { db } from "@/server/db"
import { verifyToken } from "@/server/auth/jwt"

function extractTokenFromCookie(cookieHeader: string): string {
  const match = cookieHeader.match(/(?:^|;\s*)auth_token=([^;]*)/)
  return match ? decodeURIComponent(match[1]) : ""
}

export const createTRPCContext = async (opts: FetchCreateContextFnOptions) => {
  const ip =
    opts.req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    opts.req.headers.get("cf-connecting-ip") ??
    "unknown"

  // Read token from httpOnly cookie (primary) or Authorization header (fallback)
  const cookieToken = extractTokenFromCookie(opts.req.headers.get("cookie") ?? "")

  const authHeader = opts.req.headers.get("authorization") ?? ""
  const bearerToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : ""

  const token = cookieToken || bearerToken
  const user = token ? verifyToken(token) : null

  return {
    db,
    user: user ? { id: user.userId } : null,
    ip,
  }
}

const t = initTRPC.context<typeof createTRPCContext>().create()

export const router = t.router
export const publicProcedure = t.procedure
export const protectedProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "Not authenticated" })
  }
  return next({ ctx: { ...ctx, user: ctx.user } })
})
