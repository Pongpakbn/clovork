import { initTRPC, TRPCError } from "@trpc/server"
import type { FetchCreateContextFnOptions } from "@trpc/server/adapters/fetch"
import { eq } from "drizzle-orm"
import { db } from "@/server/db"
import { auth } from "@/server/auth/auth"
import { users } from "@/server/db/schema"
import { checkRateLimit } from "@/server/lib/rate-limit-policy"
import { auditLog } from "@/server/lib/audit-log"

export const createTRPCContext = async (opts: FetchCreateContextFnOptions) => {
  const ip =
    opts.req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    opts.req.headers.get("cf-connecting-ip") ??
    "unknown"

  const session = await auth()

  let userId = session?.user?.id ?? null

  // If no session, check for guest ID header
  if (!userId) {
    const guestId = opts.req.headers.get("x-guest-id")
    if (guestId) {
      const [guest] = await db.select({ id: users.id }).from(users)
        .where(eq(users.id, guestId)).limit(1)
      if (guest) userId = guest.id
    }
  }

  return {
    db,
    user: userId ? { id: userId } : null,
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

export function rateLimitedProcedure(
  policy: { limit: number; windowMs: number },
  action: string,
) {
  return protectedProcedure.use(async ({ ctx, next }) => {
    const rl = checkRateLimit(policy, `${action}:${ctx.user.id}`)
    if (!rl.allowed) {
      auditLog("rate_limit_hit", { action, userId: ctx.user.id })
      throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: `Rate limited. Retry after ${rl.retryAfterMs}ms` })
    }
    return next()
  })
}
