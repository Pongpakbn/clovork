import { z } from "zod"

export const startSessionSchema = z.object({
  taskId: z.string().optional(),
  type: z.enum(["work", "short_break", "long_break"]),
  durationMinutes: z.number().min(1),
})

export const completeSessionSchema = z.object({
  id: z.string(),
})
