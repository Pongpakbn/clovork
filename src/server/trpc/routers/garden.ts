import { z } from "zod"
import { eq, and } from "drizzle-orm"
import { router, protectedProcedure } from "../context"
import { plants } from "@/server/db/schema"
import { plantSeed } from "@/server/lib/plants"

export const gardenRouter = router({
  list: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.select().from(plants)
      .where(eq(plants.userId, ctx.user.id))
      .orderBy(plants.plantedAt)
  }),

  plant: protectedProcedure.mutation(async ({ ctx }) => {
    return plantSeed(ctx.db, ctx.user.id)
  }),

  water: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const plant = await ctx.db.select().from(plants)
        .where(and(eq(plants.id, input.id), eq(plants.userId, ctx.user.id)))
        .get()

      if (!plant || plant.stage >= 4) return null

      // Only water once per day
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      const wateredDate = new Date(plant.wateredAt)
      wateredDate.setHours(0, 0, 0, 0)
      if (wateredDate.getTime() === today.getTime()) return null

      const newStage = Math.min(plant.stage + 1, 4)

      return ctx.db.update(plants)
        .set({ stage: newStage, wateredAt: new Date() })
        .where(and(eq(plants.id, input.id), eq(plants.userId, ctx.user.id)))
        .returning()
    }),

  stats: protectedProcedure.query(async ({ ctx }) => {
    const all = await ctx.db.select().from(plants)
      .where(eq(plants.userId, ctx.user.id))

    const total = all.length
    const blooming = all.filter(p => p.stage >= 4).length

    return { total, blooming }
  }),
})
