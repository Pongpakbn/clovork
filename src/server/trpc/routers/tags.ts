import { z } from "zod"
import { eq, and, asc, gt, or, inArray } from "drizzle-orm"
import { TRPCError } from "@trpc/server"
import { nanoid } from "nanoid"
import { router, protectedProcedure } from "../context"
import { tags, taskTags, tasks } from "@/server/db/schema"
import { POLICIES, checkRateLimit } from "@/server/lib/rate-limit-policy"
import { auditLog } from "@/server/lib/audit-log"

const DEFAULT_LIMIT = 50
const MAX_LIMIT = 200

export const tagsRouter = router({
  list: protectedProcedure
    .input(z.object({
      cursor: z.string().optional(),
      limit: z.number().min(1).max(MAX_LIMIT).optional(),
    }).optional())
    .query(async ({ ctx, input }) => {
      const limit = input?.limit ?? DEFAULT_LIMIT
      const cursor = input?.cursor

      // Cursor format: "name::id" — keyset pagination on (name, id)
      const whereCondition = cursor
        ? and(
            eq(tags.userId, ctx.user.id),
            or(
              gt(tags.name, cursor.split("::")[0]!),
              and(eq(tags.name, cursor.split("::")[0]!), gt(tags.id, cursor.split("::")[1]!)),
            ),
          )
        : eq(tags.userId, ctx.user.id)

      const rows = await ctx.db.select().from(tags)
        .where(whereCondition)
        .orderBy(asc(tags.name), asc(tags.id))
        .limit(limit + 1)

      const hasMore = rows.length > limit
      const items = hasMore ? rows.slice(0, -1) : rows
      const lastItem = items[items.length - 1]
      const nextCursor = hasMore && lastItem ? `${lastItem.name}::${lastItem.id}` : undefined

      return { items, nextCursor }
    }),

  create: protectedProcedure
    .input(z.object({
      name: z.string().min(1).max(20),
      color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Invalid hex color"),
    }))
    .mutation(async ({ ctx, input }) => {
      const check = checkRateLimit(POLICIES.TAG_WRITE, `tags:create:${ctx.user.id}`)
      if (!check.allowed) {
        auditLog("rate_limit_hit", { action: "tag_create", userId: ctx.user.id })
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: `Rate limited. Retry after ${check.retryAfterMs}ms` })
      }

      return ctx.db.insert(tags).values({
        id: nanoid(),
        userId: ctx.user.id,
        name: input.name,
        color: input.color,
      }).returning()
    }),

  update: protectedProcedure
    .input(z.object({
      id: z.string(),
      name: z.string().min(1).max(20).optional(),
      color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Invalid hex color").optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const check = checkRateLimit(POLICIES.TAG_WRITE, `tags:update:${ctx.user.id}`)
      if (!check.allowed) {
        auditLog("rate_limit_hit", { action: "tag_update", userId: ctx.user.id })
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: `Rate limited. Retry after ${check.retryAfterMs}ms` })
      }

      const { id, ...rest } = input
      const [updated] = await ctx.db.update(tags)
        .set(rest)
        .where(and(eq(tags.id, id), eq(tags.userId, ctx.user.id)))
        .returning()
      if (!updated) {
        auditLog("ownership_fail", { action: "tag_update", userId: ctx.user.id, tagId: id })
        throw new TRPCError({ code: "NOT_FOUND", message: "Tag not found" })
      }
      return updated
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const check = checkRateLimit(POLICIES.TAG_WRITE, `tags:delete:${ctx.user.id}`)
      if (!check.allowed) {
        auditLog("rate_limit_hit", { action: "tag_delete", userId: ctx.user.id })
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: `Rate limited. Retry after ${check.retryAfterMs}ms` })
      }

      return ctx.db.transaction(async (tx) => {
        const [tag] = await tx.select({ id: tags.id }).from(tags)
          .where(and(eq(tags.id, input.id), eq(tags.userId, ctx.user.id)))
          .limit(1)
        if (!tag) {
          auditLog("ownership_fail", { action: "tag_delete", userId: ctx.user.id, tagId: input.id })
          throw new TRPCError({ code: "NOT_FOUND", message: "Tag not found" })
        }

        // task_tags deleted automatically by ON DELETE CASCADE on the foreign key
        await tx.delete(tags).where(eq(tags.id, input.id))
        return { deleted: true, id: input.id }
      })
    }),

  getForTask: protectedProcedure
    .input(z.object({ taskId: z.string() }))
    .query(async ({ ctx, input }) => {
      // Verify task belongs to user before exposing its tags
      const [task] = await ctx.db.select({ id: tasks.id }).from(tasks)
        .where(and(eq(tasks.id, input.taskId), eq(tasks.userId, ctx.user.id)))
        .limit(1)
      if (!task) return []

      return ctx.db.select({
        id: tags.id,
        name: tags.name,
        color: tags.color,
      }).from(taskTags)
        .innerJoin(tags, eq(taskTags.tagId, tags.id))
        .where(eq(taskTags.taskId, input.taskId))
    }),

  setForTask: protectedProcedure
    .input(z.object({
      taskId: z.string(),
      tagIds: z.array(z.string()).max(50, "Too many tags per task"),
    }))
    .mutation(async ({ ctx, input }) => {
      const check = checkRateLimit(POLICIES.TAG_WRITE, `tags:setForTask:${ctx.user.id}`)
      if (!check.allowed) {
        auditLog("rate_limit_hit", { action: "tag_setForTask", userId: ctx.user.id })
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: `Rate limited. Retry after ${check.retryAfterMs}ms` })
      }

      return ctx.db.transaction(async (tx) => {
        // Verify task belongs to user inside transaction
        const [task] = await tx.select({ id: tasks.id }).from(tasks)
          .where(and(eq(tasks.id, input.taskId), eq(tasks.userId, ctx.user.id)))
          .limit(1)
        if (!task) {
          auditLog("ownership_fail", { action: "setForTask", userId: ctx.user.id, taskId: input.taskId })
          throw new TRPCError({ code: "NOT_FOUND", message: "Task not found" })
        }

        // Verify all tags belong to user inside transaction
        if (input.tagIds.length > 0) {
          const userTags = await tx.select({ id: tags.id }).from(tags)
            .where(and(eq(tags.userId, ctx.user.id), inArray(tags.id, input.tagIds)))
          if (userTags.length !== input.tagIds.length) {
            auditLog("ownership_fail", { action: "setForTask_tags", userId: ctx.user.id, tagIds: input.tagIds })
            throw new TRPCError({ code: "FORBIDDEN", message: "One or more tags do not belong to you" })
          }
        }

        await tx.delete(taskTags).where(eq(taskTags.taskId, input.taskId))
        if (input.tagIds.length > 0) {
          await tx.insert(taskTags).values(
            input.tagIds.map(tagId => ({ taskId: input.taskId, tagId }))
          )
        }
        return { ok: true }
      })
    }),
})
