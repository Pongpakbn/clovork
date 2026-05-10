import { z } from "zod"
import { eq } from "drizzle-orm"
import { nanoid } from "nanoid"
import { router, protectedProcedure } from "../context"
import { tasks, sessions, columns, tags, taskTags, templates, dailyStats, settings, plants, achievements } from "@/server/db/schema"

export const dataRouter = router({
  exportAll: protectedProcedure.mutation(async ({ ctx }) => {
    const userId = ctx.user.id

    const [userTasks, userSessions, userColumns, userTags, userTaskTags, userTemplates, userDailyStats, userSettings, userPlants, userAchievements] = await Promise.all([
      ctx.db.select().from(tasks).where(eq(tasks.userId, userId)),
      ctx.db.select().from(sessions).where(eq(sessions.userId, userId)),
      ctx.db.select().from(columns).where(eq(columns.userId, userId)),
      ctx.db.select().from(tags).where(eq(tags.userId, userId)),
      ctx.db.select().from(taskTags).innerJoin(tasks, eq(taskTags.taskId, tasks.id)).where(eq(tasks.userId, userId)),
      ctx.db.select().from(templates).where(eq(templates.userId, userId)),
      ctx.db.select().from(dailyStats).where(eq(dailyStats.userId, userId)),
      ctx.db.select().from(settings).where(eq(settings.userId, userId)),
      ctx.db.select().from(plants).where(eq(plants.userId, userId)),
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
      templates: userTemplates,
      dailyStats: userDailyStats,
      settings: userSettings[0] ?? null,
      plants: userPlants,
      achievements: userAchievements,
    }
  }),

  importAll: protectedProcedure
    .input(z.object({
      data: z.string(),
    }))
    .mutation(async ({ ctx, input }) => {
      const parsed = JSON.parse(input.data)
      if (!parsed.version || !parsed.tasks) {
        throw new Error("Invalid backup file format")
      }

      const userId = ctx.user.id
      const idMap = new Map<string, string>()

      // Columns
      if (parsed.columns) {
        for (const col of parsed.columns) {
          const newId = nanoid()
          idMap.set(col.id, newId)
          await ctx.db.insert(columns).values({
            id: newId,
            userId,
            title: col.title,
            position: col.position,
            color: col.color,
          }).onConflictDoNothing()
        }
      }

      // Tags
      if (parsed.tags) {
        for (const tag of parsed.tags) {
          const newId = nanoid()
          idMap.set(tag.id, newId)
          await ctx.db.insert(tags).values({
            id: newId,
            userId,
            name: tag.name,
            color: tag.color,
          }).onConflictDoNothing()
        }
      }

      // Tasks
      if (parsed.tasks) {
        for (const task of parsed.tasks) {
          const newId = nanoid()
          idMap.set(task.id, newId)
          await ctx.db.insert(tasks).values({
            id: newId,
            userId,
            title: task.title,
            description: task.description,
            columnId: idMap.get(task.columnId) ?? task.columnId,
            position: task.position,
            pomodorosEstimate: task.pomodorosEstimate,
            pomodorosCompleted: task.pomodorosCompleted,
            dueDate: task.dueDate,
            recurrence: task.recurrence ?? "none",
            createdAt: new Date(task.createdAt),
            updatedAt: new Date(),
          }).onConflictDoNothing()
        }
      }

      // Task tags
      if (parsed.taskTags) {
        for (const tt of parsed.taskTags) {
          const newTaskId = idMap.get(tt.taskId)
          const newTagId = idMap.get(tt.tagId)
          if (newTaskId && newTagId) {
            await ctx.db.insert(taskTags).values({
              taskId: newTaskId,
              tagId: newTagId,
            }).onConflictDoNothing()
          }
        }
      }

      // Sessions
      if (parsed.sessions) {
        for (const session of parsed.sessions) {
          const newId = nanoid()
          await ctx.db.insert(sessions).values({
            id: newId,
            userId,
            taskId: session.taskId ? (idMap.get(session.taskId) ?? null) : null,
            type: session.type,
            durationMinutes: session.durationMinutes,
            startedAt: new Date(session.startedAt),
            completedAt: session.completedAt ? new Date(session.completedAt) : null,
            completed: session.completed,
          }).onConflictDoNothing()
        }
      }

      // Daily stats
      if (parsed.dailyStats) {
        for (const stat of parsed.dailyStats) {
          const statId = `${userId}_${stat.date}`
          await ctx.db.insert(dailyStats).values({
            id: statId,
            userId,
            date: stat.date,
            totalPomodoros: stat.totalPomodoros,
            totalWorkMinutes: stat.totalWorkMinutes,
          }).onConflictDoNothing()
        }
      }

      // Templates
      if (parsed.templates) {
        for (const tpl of parsed.templates) {
          const newId = nanoid()
          await ctx.db.insert(templates).values({
            id: newId,
            userId,
            name: tpl.name,
            type: tpl.type,
            durationMinutes: tpl.durationMinutes,
            taskId: tpl.taskId ? (idMap.get(tpl.taskId) ?? null) : null,
            createdAt: new Date(tpl.createdAt),
          }).onConflictDoNothing()
        }
      }

      return { success: true, imported: { tasks: parsed.tasks?.length ?? 0, sessions: parsed.sessions?.length ?? 0 } }
    }),
})
