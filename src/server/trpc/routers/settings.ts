import { eq } from "drizzle-orm"
import { nanoid } from "nanoid"
import { router, protectedProcedure } from "../context"
import { settings } from "@/server/db/schema"
import { updateSettingsSchema } from "@/lib/validators/settings"
import { DEFAULT_SETTINGS } from "@/server/lib/defaults"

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

  update: protectedProcedure
    .input(updateSettingsSchema)
    .mutation(async ({ ctx, input }) => {
      return ctx.db.update(settings)
        .set(input)
        .where(eq(settings.userId, ctx.user.id))
        .returning()
    }),
})
