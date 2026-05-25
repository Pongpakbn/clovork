import { nanoid } from "nanoid"
import { eq } from "drizzle-orm"
import { z } from "zod"
import { TRPCError } from "@trpc/server"
import { router, publicProcedure } from "../context"
import { users, settings, columns } from "@/server/db/schema"
import { hashPassword } from "@/server/auth/password"
import { rateLimit } from "@/lib/rate-limit"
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
      if (rateLimit(ctx.ip, 3, 60_000)) {
        throw new TRPCError({
          code: "TOO_MANY_REQUESTS",
          message: "Too many registration attempts. Please wait a moment.",
        })
      }

      const email = normalizeEmail(input.email)

      const [existing] = await ctx.db.select()
        .from(users)
        .where(eq(users.email, email))
        .limit(1)

      if (existing) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "Registration failed. Please try again.",
        })
      }

      const userId = nanoid()
      const hashedPassword = await hashPassword(input.password)
      const now = new Date()

      await ctx.db.insert(users).values({
        id: userId,
        email,
        password: hashedPassword,
        name: input.name,
        createdAt: now,
      })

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
      for (const col of defaultColumns) {
        await ctx.db.insert(columns).values(col)
      }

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
