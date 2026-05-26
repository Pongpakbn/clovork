import { z } from "zod"
import { eq, sql } from "drizzle-orm"
import { nanoid } from "nanoid"
import { TRPCError } from "@trpc/server"
import { router, protectedProcedure } from "../context"
import { tasks, sessions, columns, tags, taskTags, dailyStats, settings, achievements } from "@/server/db/schema"
import { POLICIES, checkRateLimit } from "@/server/lib/rate-limit-policy"
import { auditLog } from "@/server/lib/audit-log"

const CURRENT_IMPORT_VERSION = 1

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Invalid hex color")
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format (expected YYYY-MM-DD)")

// Strict schemas for imported entities
const importColumnSchema = z.object({
  id: z.string(),
  title: z.string().min(1).max(100),
  position: z.number(),
  color: z.string().nullable().optional(),
})

const importTagSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(20),
  color: hexColor,
})

const importTaskSchema = z.object({
  id: z.string(),
  title: z.string().min(1).max(200),
  description: z.string().max(2000).nullable().optional(),
  columnId: z.string(),
  position: z.number(),
  pomodorosEstimate: z.number().nullable().optional(),
  pomodorosCompleted: z.number().nullable().optional(),
  dueDate: dateStr.nullable().optional(),
  recurrence: z.enum(["none", "daily", "weekly"]).optional(),
  createdAt: z.string().datetime({ offset: true }),
})

const importTaskTagSchema = z.object({
  taskId: z.string(),
  tagId: z.string(),
})

const importSessionSchema = z.object({
  id: z.string().optional(),
  taskId: z.string().nullable().optional(),
  type: z.enum(["work", "short_break", "long_break"]),
  durationMinutes: z.number().min(1).max(120),
  startedAt: z.string().datetime({ offset: true }),
  completedAt: z.string().datetime({ offset: true }).nullable().optional(),
  completed: z.boolean().optional(),
})

const importDailyStatSchema = z.object({
  date: dateStr,
  totalPomodoros: z.number().min(0),
  totalWorkMinutes: z.number().min(0),
})

const importSchema = z.object({
  version: z.number(),
  tasks: z.array(importTaskSchema).max(500),
  columns: z.array(importColumnSchema).max(100).optional(),
  tags: z.array(importTagSchema).max(200).optional(),
  taskTags: z.array(importTaskTagSchema).max(1000).optional(),
  sessions: z.array(importSessionSchema).max(1000).optional(),
  dailyStats: z.array(importDailyStatSchema).max(500).optional(),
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
      const rl = checkRateLimit(POLICIES.DATA_IMPORT, `data:import:${ctx.user.id}`)
      if (!rl.allowed) {
        auditLog("rate_limit_hit", { action: "data_import", userId: ctx.user.id })
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: `Rate limited. Retry after ${rl.retryAfterMs}ms` })
      }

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

      const result = await ctx.db.transaction(async (tx) => {
        const idMap = new Map<string, string>()

        // Columns — bulk insert
        if (parsed.columns?.length) {
          const values = parsed.columns.map(col => {
            const newId = nanoid()
            idMap.set(col.id, newId)
            return { id: newId, userId, title: col.title, position: col.position, color: col.color ?? null }
          })
          await tx.insert(columns).values(values)
        }

        // Tags — bulk insert
        if (parsed.tags?.length) {
          const values = parsed.tags.map(tag => {
            const newId = nanoid()
            idMap.set(tag.id, newId)
            return { id: newId, userId, name: tag.name, color: tag.color }
          })
          await tx.insert(tags).values(values)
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
          await tx.insert(tasks).values(values)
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
            await tx.insert(taskTags).values(valid)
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
          await tx.insert(sessions).values(values)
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
          await tx.insert(dailyStats).values(values)
            .onConflictDoUpdate({
              target: dailyStats.id,
              set: {
                totalPomodoros: sql`GREATEST(${dailyStats.totalPomodoros}, excluded.total_pomodoros)`,
                totalWorkMinutes: sql`GREATEST(${dailyStats.totalWorkMinutes}, excluded.total_work_minutes)`,
              },
            })
        }

        return { success: true as const, imported: { tasks: parsed.tasks.length, sessions: parsed.sessions?.length ?? 0, skippedTaskTags } }
      })

      return result
    }),
})
