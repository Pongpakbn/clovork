import { nanoid } from "nanoid"
import { eq } from "drizzle-orm"
import { plants } from "@/server/db/schema"

const PLANT_TYPES = ["tree", "flower", "bush", "succulent"] as const
const GRID_SIZE = 12

interface DbLike {
  select: typeof import("@/server/db")["db"]["select"]
  insert: typeof import("@/server/db")["db"]["insert"]
}

export async function plantSeed(database: DbLike, userId: string) {
  const existing = await database.select({ position: plants.position }).from(plants)
    .where(eq(plants.userId, userId))

  if (existing.length >= GRID_SIZE) return null

  const usedPositions = new Set(existing.map(p => p.position))
  let position = 0
  for (let i = 0; i < GRID_SIZE; i++) {
    if (!usedPositions.has(i)) {
      position = i
      break
    }
  }

  const type = PLANT_TYPES[Math.floor(Math.random() * PLANT_TYPES.length)]
  const now = new Date()

  return database.insert(plants).values({
    id: nanoid(),
    userId,
    type,
    plantedAt: now,
    wateredAt: now,
    stage: 1,
    position,
  }).returning()
}
