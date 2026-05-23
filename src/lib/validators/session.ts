import { z } from "zod"

export const startSessionSchema = z.object({
  taskId: z.string().optional(),
  type: z.enum(["work", "short_break", "long_break"]),
  durationMinutes: z.number().min(1).max(120),
  tagId: z.string().optional(),
})

export const completeSessionSchema = z.object({
  id: z.string(),
})
