import { z } from "zod"

export const createTaskSchema = z.object({
  title: z.string().min(1).max(200).transform(v => v.trim()),
  description: z.string().max(2000).optional(),
  columnId: z.string(),
  position: z.number(),
  pomodorosEstimate: z.number().min(1).default(1),
  dueDate: z.string().optional().nullable(),
  recurrence: z.enum(["none", "daily", "weekly"]).default("none"),
})

export const updateTaskSchema = z.object({
  id: z.string(),
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(2000).optional().nullable(),
  columnId: z.string().optional(),
  position: z.number().optional(),
  pomodorosEstimate: z.number().min(1).optional(),
  pomodorosCompleted: z.number().min(0).optional(),
  dueDate: z.string().optional().nullable(),
  recurrence: z.enum(["none", "daily", "weekly"]).optional(),
})

export const moveTaskSchema = z.object({
  id: z.string(),
  columnId: z.string(),
  position: z.number(),
})
