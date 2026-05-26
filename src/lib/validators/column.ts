import { z } from "zod"

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Invalid hex color")

export const createColumnSchema = z.object({
  id: z.string().max(50),
  title: z.string().min(1).max(50),
  position: z.number().min(0),
  color: hexColor.optional(),
})

export const updateColumnSchema = z.object({
  id: z.string(),
  title: z.string().min(1).max(50).optional(),
  position: z.number().min(0).optional(),
  color: hexColor.optional(),
})
