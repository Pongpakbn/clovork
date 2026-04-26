import { z } from "zod"
import { nanoid } from "nanoid"
import { eq, and, sql } from "drizzle-orm"
import { router, protectedProcedure } from "../context"
import { plants } from "@/server/db/schema"

const PLANT_TYPES = ["tree", "flower", "bush", "succulent"] as const
const GRID_SIZE = 12

export const gardenRouter = router({
  list: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.select().from(plants)
      .where(eq(plants.userId, ctx.user.id))
      .orderBy(plants.plantedAt)
  }),

  plant: protectedProcedure.mutation(async ({ ctx }) => {
    // Find next available position
    const existing = await ctx.db.select({ position: plants.position }).from(plants)
      .where(eq(plants.userId, ctx.user.id))

    const usedPositions = new Set(existing.map(p => p.position))
    let position = 0
    for (let i = 0; i < GRID_SIZE; i++) {
      if (!usedPositions.has(i)) {
        position = i
        break
      }
    }

    const type = PLANT_TYPES[Math.floor(Math.random() * PLANT_TYPES.length)] as typeof PLANT_TYPES[number]
    const now = new Date()

    return ctx.db.insert(plants).values({
      id: nanoid(),
      userId: ctx.user.id,
      type,
      plantedAt: now,
      wateredAt: now,
      stage: 1,
      position,
    }).returning()
  }),

  water: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const plant = await ctx.db.select().from(plants)
        .where(and(eq(plants.id, input.id), eq(plants.userId, ctx.user.id)))
        .get()

      if (!plant || plant.stage >= 4) return null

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
