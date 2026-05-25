import { initTRPC, TRPCError } from "@trpc/server"
import type { FetchCreateContextFnOptions } from "@trpc/server/adapters/fetch"
import { db } from "@/server/db"
import { auth } from "@/server/auth/auth"

export const createTRPCContext = async (opts: FetchCreateContextFnOptions) => {
  const ip =
    opts.req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    opts.req.headers.get("cf-connecting-ip") ??
    "unknown"

  const session = await auth()

  return {
    db,
    user: session?.user?.id ? { id: session.user.id } : null,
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
