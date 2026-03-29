import { initTRPC, TRPCError } from "@trpc/server"
import { db } from "@/server/db"
import { verifyToken } from "@/server/auth/jwt"

export const createTRPCContext = async (opts: { headers: Headers }) => {
  const cookieHeader = opts.headers.get("cookie") ?? ""
  const token = cookieHeader
    .split(";")
    .map(c => c.trim())
    .find(c => c.startsWith("token="))
    ?.split("=")[1]

  const user = token ? verifyToken(token) : null

  return {
    db,
    user: user ? { id: user.userId } : null,
    ...opts,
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
