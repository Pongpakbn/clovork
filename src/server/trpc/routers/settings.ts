import { eq } from "drizzle-orm"
import { nanoid } from "nanoid"
import { router, protectedProcedure } from "../context"
import { settings } from "@/server/db/schema"
import { updateSettingsSchema } from "@/lib/validators/settings"

export const settingsRouter = router({
  get: protectedProcedure.query(async ({ ctx }) => {
    const existing = await ctx.db.select().from(settings)
      .where(eq(settings.userId, ctx.user.id))
      .get()

    if (!existing) {
      // Create defaults if not exist
      const defaults = {
        id: nanoid(),
        userId: ctx.user.id,
        workDuration: 25,
        shortBreakDuration: 5,
        longBreakDuration: 15,
        sessionsBeforeLongBreak: 4,
        autoStartBreaks: false,
        autoStartWork: false,
        theme: "system" as const,
        timerTheme: "default" as const,
        lofiEnabled: false,
        lofiVolume: 50,
        rainEnabled: false,
        rainVolume: 50,
        cafeEnabled: false,
        cafeVolume: 50,
        fireEnabled: false,
        fireVolume: 50,
        dailyPomodoroGoal: 8,
        weeklyPomodoroGoal: 40,
        alarmSound: "chime",
        backgroundId: "cozy-room",
        customBackgroundUrl: null,
      }
      await ctx.db.insert(settings).values(defaults)
      return defaults
    }
    return existing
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
