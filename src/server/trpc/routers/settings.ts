import { eq } from "drizzle-orm"
import { nanoid } from "nanoid"
import { TRPCError } from "@trpc/server"
import { router, protectedProcedure, rateLimitedProcedure } from "../context"
import { settings } from "@/server/db/schema"
import { updateSettingsSchema } from "@/lib/validators/settings"
import { DEFAULT_SETTINGS } from "@/server/lib/defaults"
import { POLICIES } from "@/server/lib/rate-limit-policy"
import { assertFound } from "@/server/lib/ownership"

export const settingsRouter = router({
  get: protectedProcedure.query(async ({ ctx }) => {
    const [existing] = await ctx.db.select().from(settings)
      .where(eq(settings.userId, ctx.user.id))
      .limit(1)

    if (existing) return existing

    const defaults = {
      id: nanoid(),
      userId: ctx.user.id,
      ...DEFAULT_SETTINGS,
    }
    await ctx.db.insert(settings).values(defaults).onConflictDoNothing()
    return (await ctx.db.select().from(settings)
      .where(eq(settings.userId, ctx.user.id))
      .limit(1))[0] ?? defaults
  }),

  update: rateLimitedProcedure(POLICIES.SETTINGS_WRITE, "settings:update")
    .input(updateSettingsSchema)
    .mutation(async ({ ctx, input }) => {
      const result = await ctx.db.update(settings)
        .set(input)
        .where(eq(settings.userId, ctx.user.id))
        .returning()
      return assertFound(result, "Settings")
    }),
})
