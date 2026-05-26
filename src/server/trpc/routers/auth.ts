import { nanoid } from "nanoid"
import { eq } from "drizzle-orm"
import { z } from "zod"
import { TRPCError } from "@trpc/server"
import { router, publicProcedure } from "../context"
import { users, settings, columns } from "@/server/db/schema"
import { hashPassword } from "@/server/auth/password"
import { rateLimit } from "@/server/lib/rate-limit"
import { auditLog } from "@/server/lib/audit-log"
import { normalizeEmail } from "@/lib/normalize-email"
import { DEFAULT_SETTINGS } from "@/server/lib/defaults"

export const authRouter = router({
  register: publicProcedure
    .input(z.object({
      name: z.string().min(1).max(100),
      email: z.string().email(),
      password: z.string().min(8).max(72),
    }))
    .mutation(async ({ ctx, input }) => {
      const rl = rateLimit(`auth:register:${ctx.ip}`, 3, 60_000)
      if (!rl.allowed) {
        auditLog("rate_limit_hit", { action: "register", ip: ctx.ip })
        throw new TRPCError({
          code: "TOO_MANY_REQUESTS",
          message: "Too many registration attempts. Please wait a moment.",
        })
      }

      const email = normalizeEmail(input.email)

      const userId = nanoid()
      const hashedPassword = await hashPassword(input.password)
      const now = new Date()

      // Use onConflictDoNothing on email unique constraint to prevent race condition
      const [inserted] = await ctx.db.insert(users).values({
        id: userId,
        email,
        password: hashedPassword,
        name: input.name,
        createdAt: now,
      }).onConflictDoNothing({
        target: users.email,
      }).returning()

      if (!inserted) {
        auditLog("auth_failure", { action: "register_duplicate", ip: ctx.ip })
        throw new TRPCError({
          code: "CONFLICT",
          message: "An account with this email already exists.",
        })
      }

      await ctx.db.insert(settings).values({
        id: nanoid(),
        userId,
        ...DEFAULT_SETTINGS,
      })

      const defaultColumns = [
        { id: nanoid(), userId, title: "Backlog", position: 0, color: "#6b7280" },
        { id: nanoid(), userId, title: "To Do", position: 1, color: "#3b82f6" },
        { id: nanoid(), userId, title: "In Progress", position: 2, color: "#f59e0b" },
        { id: nanoid(), userId, title: "Done", position: 3, color: "#22c55e" },
      ]
      await ctx.db.insert(columns).values(defaultColumns)

      return {
        user: { id: userId, email, name: input.name },
      }
    }),

  me: publicProcedure.query(async ({ ctx }) => {
    if (!ctx.user) return null
    const [user] = await ctx.db.select({
      id: users.id,
      email: users.email,
      name: users.name,
    }).from(users).where(eq(users.id, ctx.user.id)).limit(1)
    return user ?? null
  }),
})
