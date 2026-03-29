import { nanoid } from "nanoid"
import { eq } from "drizzle-orm"
import { z } from "zod"
import { router, publicProcedure } from "../context"
import { users, settings, columns } from "@/server/db/schema"
import { hashPassword, verifyPassword } from "@/server/auth/password"
import { signToken } from "@/server/auth/jwt"

const COOKIE_MAX_AGE = 60 * 60 * 24 * 7 // 7 days

export const authRouter = router({
  register: publicProcedure
    .input(z.object({
      name: z.string().min(1),
      email: z.string().email(),
      password: z.string().min(6),
    }))
    .mutation(async ({ ctx, input }) => {
      // Check if email exists
      const existing = await ctx.db.select()
        .from(users)
        .where(eq(users.email, input.email))
        .get()

      if (existing) {
        throw new Error("Email already registered")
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

      // Create default settings for user
      await ctx.db.insert(settings).values({
        id: nanoid(),
        userId,
        workDuration: 25,
        shortBreakDuration: 5,
        longBreakDuration: 15,
        sessionsBeforeLongBreak: 4,
        autoStartBreaks: false,
        autoStartWork: false,
        theme: "system",
        timerTheme: "default",
        lofiEnabled: false,
        lofiVolume: 50,
        rainEnabled: false,
        rainVolume: 50,
        cafeEnabled: false,
        cafeVolume: 50,
        fireEnabled: false,
        fireVolume: 50,
        dailyPomodoroGoal: 8,
      })

      // Create default columns for user
      const defaultColumns = [
        { id: "backlog", userId, title: "Backlog", position: 0, color: "#6b7280" },
        { id: "todo", userId, title: "To Do", position: 1, color: "#3b82f6" },
        { id: "doing", userId, title: "In Progress", position: 2, color: "#f59e0b" },
        { id: "done", userId, title: "Done", position: 3, color: "#22c55e" },
      ]
      for (const col of defaultColumns) {
        await ctx.db.insert(columns).values(col)
      }

      const token = signToken(userId)

      return {
        token,
        user: { id: userId, email: input.email, name: input.name },
        cookieOptions: {
          maxAge: COOKIE_MAX_AGE,
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax" as const,
        },
      }
    }),

  login: publicProcedure
    .input(z.object({
      email: z.string().email(),
      password: z.string(),
    }))
    .mutation(async ({ ctx, input }) => {
      const user = await ctx.db.select()
        .from(users)
        .where(eq(users.email, input.email))
        .get()

      if (!user) {
        throw new Error("Invalid email or password")
      }

      const valid = await verifyPassword(input.password, user.password)
      if (!valid) {
        throw new Error("Invalid email or password")
      }

      const token = signToken(user.id)

      return {
        token,
        user: { id: user.id, email: user.email, name: user.name },
        cookieOptions: {
          maxAge: COOKIE_MAX_AGE,
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax" as const,
        },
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
