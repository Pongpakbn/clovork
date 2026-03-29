import { z } from "zod"

export const createColumnSchema = z.object({
  id: z.string(),
  title: z.string().min(1),
  position: z.number(),
  color: z.string().optional(),
})

export const updateColumnSchema = z.object({
  id: z.string(),
  title: z.string().min(1).optional(),
  position: z.number().optional(),
  color: z.string().optional(),
})
