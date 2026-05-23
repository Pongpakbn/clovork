import { z } from "zod"
import { eq, sql } from "drizzle-orm"
import { nanoid } from "nanoid"
import { TRPCError } from "@trpc/server"
import { router, protectedProcedure } from "../context"
import { tasks, sessions, columns, tags, taskTags, dailyStats, settings, achievements } from "@/server/db/schema"

const CURRENT_IMPORT_VERSION = 1

// Strict schemas for imported entities
const importColumnSchema = z.object({
  id: z.string(),
  title: z.string().min(1).max(100),
  position: z.number(),
  color: z.string().nullable().optional(),
})

const importTagSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(50),
  color: z.string().min(1),
})

const importTaskSchema = z.object({
  id: z.string(),
  title: z.string().min(1).max(200),
  description: z.string().max(2000).nullable().optional(),
  columnId: z.string(),
  position: z.number(),
  pomodorosEstimate: z.number().nullable().optional(),
  pomodorosCompleted: z.number().nullable().optional(),
  dueDate: z.string().nullable().optional(),
  recurrence: z.enum(["none", "daily", "weekly"]).optional(),
  createdAt: z.string(),
})

const importTaskTagSchema = z.object({
  taskId: z.string(),
  tagId: z.string(),
})

const importSessionSchema = z.object({
  id: z.string().optional(),
  taskId: z.string().nullable().optional(),
  type: z.enum(["work", "short_break", "long_break"]),
  durationMinutes: z.number(),
  startedAt: z.string(),
  completedAt: z.string().nullable().optional(),
  completed: z.boolean().optional(),
})

const importDailyStatSchema = z.object({
  date: z.string(),
  totalPomodoros: z.number(),
  totalWorkMinutes: z.number(),
})

const importSchema = z.object({
  version: z.number(),
  tasks: z.array(importTaskSchema),
  columns: z.array(importColumnSchema).optional(),
  tags: z.array(importTagSchema).optional(),
  taskTags: z.array(importTaskTagSchema).optional(),
  sessions: z.array(importSessionSchema).optional(),
  dailyStats: z.array(importDailyStatSchema).optional(),
})

export const dataRouter = router({
  exportAll: protectedProcedure.mutation(async ({ ctx }) => {
    const userId = ctx.user.id

    const [userTasks, userSessions, userColumns, userTags, userTaskTags, userDailyStats, userSettings, userAchievements] = await Promise.all([
      ctx.db.select().from(tasks).where(eq(tasks.userId, userId)),
      ctx.db.select().from(sessions).where(eq(sessions.userId, userId)),
      ctx.db.select().from(columns).where(eq(columns.userId, userId)),
      ctx.db.select().from(tags).where(eq(tags.userId, userId)),
      ctx.db.select().from(taskTags).innerJoin(tasks, eq(taskTags.taskId, tasks.id)).where(eq(tasks.userId, userId)),
      ctx.db.select().from(dailyStats).where(eq(dailyStats.userId, userId)),
      ctx.db.select().from(settings).where(eq(settings.userId, userId)),
      ctx.db.select().from(achievements).where(eq(achievements.userId, userId)),
    ])

    return {
      version: 1,
      exportedAt: new Date().toISOString(),
      tasks: userTasks,
      sessions: userSessions,
      columns: userColumns,
      tags: userTags,
      taskTags: userTaskTags.map(r => r.task_tags),
      dailyStats: userDailyStats,
      settings: userSettings[0] ?? null,
      achievements: userAchievements,
    }
  }),

  importAll: protectedProcedure
    .input(z.object({
      data: z.string().max(10_000_000, "Import data too large (max 10MB)"),
    }))
    .mutation(async ({ ctx, input }) => {
      let raw: unknown
      try {
        raw = JSON.parse(input.data)
      } catch {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid JSON data" })
      }

      const version = (raw as Record<string, unknown>)?.version
      if (typeof version !== "number") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Missing version field in backup file" })
      }
      if (version > CURRENT_IMPORT_VERSION) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Backup file version ${version} is newer than this app supports (${CURRENT_IMPORT_VERSION}). Please update the app.` })
      }

      const validation = importSchema.safeParse(raw)
      if (!validation.success) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Invalid backup file format: " + validation.error.issues.map(i => i.message).join(", "),
        })
      }
      const parsed = validation.data
      const userId = ctx.user.id
      const idMap = new Map<string, string>()

      // Columns — bulk insert
      if (parsed.columns?.length) {
        const values = parsed.columns.map(col => {
          const newId = nanoid()
          idMap.set(col.id, newId)
          return { id: newId, userId, title: col.title, position: col.position, color: col.color ?? null }
        })
        await ctx.db.insert(columns).values(values).onConflictDoNothing()
      }

      // Tags — bulk insert
      if (parsed.tags?.length) {
        const values = parsed.tags.map(tag => {
          const newId = nanoid()
          idMap.set(tag.id, newId)
          return { id: newId, userId, name: tag.name, color: tag.color }
        })
        await ctx.db.insert(tags).values(values).onConflictDoNothing()
      }

      // Tasks — bulk insert
      if (parsed.tasks.length) {
        const now = new Date()
        const values = parsed.tasks.map(task => {
          const newId = nanoid()
          idMap.set(task.id, newId)
          return {
            id: newId,
            userId,
            title: task.title,
            description: task.description ?? null,
            columnId: idMap.get(task.columnId) ?? task.columnId,
            position: task.position,
            pomodorosEstimate: task.pomodorosEstimate ?? 1,
            pomodorosCompleted: task.pomodorosCompleted ?? 0,
            dueDate: task.dueDate ?? null,
            recurrence: task.recurrence ?? "none",
            createdAt: new Date(task.createdAt),
            updatedAt: now,
          }
        })
        await ctx.db.insert(tasks).values(values).onConflictDoNothing()
      }

      // Task tags — bulk insert (count skipped)
      let skippedTaskTags = 0
      if (parsed.taskTags?.length) {
        const valid: { taskId: string; tagId: string }[] = []
        for (const tt of parsed.taskTags) {
          const taskId = idMap.get(tt.taskId)
          const tagId = idMap.get(tt.tagId)
          if (taskId && tagId) {
            valid.push({ taskId, tagId })
          } else {
            skippedTaskTags++
          }
        }
        if (valid.length) {
          await ctx.db.insert(taskTags).values(valid).onConflictDoNothing()
        }
      }

      // Sessions — bulk insert
      if (parsed.sessions?.length) {
        const values = parsed.sessions.map(session => ({
          id: nanoid(),
          userId,
          taskId: session.taskId ? (idMap.get(session.taskId) ?? null) : null,
          type: session.type,
          durationMinutes: session.durationMinutes,
          startedAt: new Date(session.startedAt),
          completedAt: session.completedAt ? new Date(session.completedAt) : null,
          completed: session.completed ?? false,
        }))
        await ctx.db.insert(sessions).values(values).onConflictDoNothing()
      }

      // Daily stats — bulk insert with conflict merge
      if (parsed.dailyStats?.length) {
        const values = parsed.dailyStats.map(stat => ({
          id: `${userId}_${stat.date}`,
          userId,
          date: stat.date,
          totalPomodoros: stat.totalPomodoros,
          totalWorkMinutes: stat.totalWorkMinutes,
        }))
        await ctx.db.insert(dailyStats).values(values)
          .onConflictDoUpdate({
            target: dailyStats.id,
            set: {
              totalPomodoros: sql`MAX(${dailyStats.totalPomodoros}, excluded.total_pomodoros)`,
              totalWorkMinutes: sql`MAX(${dailyStats.totalWorkMinutes}, excluded.total_work_minutes)`,
            },
          })
      }

      return { success: true, imported: { tasks: parsed.tasks.length, sessions: parsed.sessions?.length ?? 0, skippedTaskTags } }
    }),
})
