import { nanoid } from "nanoid"
import { eq } from "drizzle-orm"
import { z } from "zod"
import { TRPCError } from "@trpc/server"
import { router, publicProcedure } from "../context"
import { users, settings, columns } from "@/server/db/schema"
import { hashPassword, verifyPassword } from "@/server/auth/password"
import { signToken } from "@/server/auth/jwt"
import { rateLimit } from "@/lib/rate-limit"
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
      const existing = await ctx.db.select()
        .from(users)
        .where(eq(users.email, input.email))
        .get()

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
        email: input.email,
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
        token: signToken(userId),
        user: { id: userId, email: input.email, name: input.name },
      }
    }),

  login: publicProcedure
    .input(z.object({
      email: z.string().email(),
      password: z.string(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (rateLimit(ctx.ip, 5, 60_000)) {
        throw new TRPCError({
          code: "TOO_MANY_REQUESTS",
          message: "Too many login attempts. Please wait a moment.",
        })
      }

      const user = await ctx.db.select()
        .from(users)
        .where(eq(users.email, input.email))
        .get()

      if (!user) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "Invalid email or password",
        })
      }

      const valid = await verifyPassword(input.password, user.password)
      if (!valid) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "Invalid email or password",
        })
      }

      return {
        token: signToken(user.id),
        user: { id: user.id, email: user.email, name: user.name },
      }
    }),

  me: publicProcedure.query(async ({ ctx }) => {
    if (!ctx.user) return null
    const user = await ctx.db.select({
      id: users.id,
      email: users.email,
      name: users.name,
    }).from(users).where(eq(users.id, ctx.user.id)).get()
    return user ?? null
  }),
})
