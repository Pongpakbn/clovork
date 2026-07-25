import { z } from "zod"
import { nanoid } from "nanoid"
import { saveJSON, KEYS } from "./storage"
import {
  listColumns, listTags, listTasks, listTaskTags, listSessions, listDailyStats,
  getSettings,
} from "./collections"
import { listUnlocked } from "./achievements"
import type { Column, Tag, Task, TaskTag, Session, DailyStat } from "./types"

export const CURRENT_IMPORT_VERSION = 1

// Strict import schemas (same constraints as the legacy server data router).
const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Invalid hex color")
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format (expected YYYY-MM-DD)")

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
const importTaskTagSchema = z.object({ taskId: z.string(), tagId: z.string() })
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

export interface Backup {
  version: number
  exportedAt: string
  tasks: Task[]
  sessions: Session[]
  columns: Column[]
  tags: Tag[]
  taskTags: TaskTag[]
  dailyStats: DailyStat[]
  settings: ReturnType<typeof getSettings> | null
  achievements: { badgeId: string; unlockedAt: string }[]
}

export function exportAll(): Backup {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    tasks: listTasks(),
    sessions: listSessions(),
    columns: listColumns(),
    tags: listTags(),
    taskTags: listTaskTags(),
    dailyStats: listDailyStats(),
    settings: getSettings(),
    achievements: listUnlocked(),
  }
}

/**
 * Validate and merge a backup into local storage. Mirrors the legacy server
 * import: entities get fresh IDs (with an old→new map), and dailyStats merge
 * by taking the max per day. Throws on invalid input.
 */
export function importAll(data: string): {
  success: true
  imported: { tasks: number; sessions: number; skippedTaskTags: number }
} {
  let raw: unknown
  try {
    raw = JSON.parse(data)
  } catch {
    throw new Error("Invalid JSON data")
  }

  const version = (raw as Record<string, unknown> | null)?.version
  if (typeof version !== "number") {
    throw new Error("Missing version field in backup file")
  }
  if (version > CURRENT_IMPORT_VERSION) {
    throw new Error(
      `Backup file version ${version} is newer than this app supports (${CURRENT_IMPORT_VERSION}). Please update the app.`
    )
  }

  const validation = importSchema.safeParse(raw)
  if (!validation.success) {
    throw new Error(
      "Invalid backup file format: " + validation.error.issues.map((i) => i.message).join(", ")
    )
  }
  const parsed = validation.data
  const idMap = new Map<string, string>()

  // Columns
  if (parsed.columns?.length) {
    const cols = listColumns()
    for (const col of parsed.columns) {
      const newId = nanoid()
      idMap.set(col.id, newId)
      cols.push({ id: newId, title: col.title, position: col.position, color: col.color ?? null })
    }
    saveJSON(KEYS.columns, cols)
  }

  // Tags
  if (parsed.tags?.length) {
    const tags = listTags()
    for (const tag of parsed.tags) {
      const newId = nanoid()
      idMap.set(tag.id, newId)
      tags.push({ id: newId, name: tag.name, color: tag.color })
    }
    saveJSON(KEYS.tags, tags)
  }

  // Tasks
  if (parsed.tasks.length) {
    const tasks = listTasks()
    const now = new Date().toISOString()
    for (const task of parsed.tasks) {
      const newId = nanoid()
      idMap.set(task.id, newId)
      tasks.push({
        id: newId,
        title: task.title,
        description: task.description ?? null,
        columnId: idMap.get(task.columnId) ?? task.columnId,
        position: task.position,
        pomodorosEstimate: task.pomodorosEstimate ?? 1,
        pomodorosCompleted: task.pomodorosCompleted ?? 0,
        dueDate: task.dueDate ?? null,
        recurrence: task.recurrence ?? "none",
        createdAt: new Date(task.createdAt).toISOString(),
        updatedAt: now,
      })
    }
    saveJSON(KEYS.tasks, tasks)
  }

  // Task tags (count dangling refs)
  let skippedTaskTags = 0
  if (parsed.taskTags?.length) {
    const tts = listTaskTags()
    for (const tt of parsed.taskTags) {
      const taskId = idMap.get(tt.taskId)
      const tagId = idMap.get(tt.tagId)
      if (taskId && tagId) tts.push({ taskId, tagId })
      else skippedTaskTags++
    }
    saveJSON(KEYS.taskTags, tts)
  }

  // Sessions
  if (parsed.sessions?.length) {
    const sessions = listSessions()
    for (const s of parsed.sessions) {
      sessions.push({
        id: nanoid(),
        taskId: s.taskId ? (idMap.get(s.taskId) ?? null) : null,
        type: s.type,
        durationMinutes: s.durationMinutes,
        startedAt: new Date(s.startedAt).toISOString(),
        completedAt: s.completedAt ? new Date(s.completedAt).toISOString() : null,
        completed: s.completed ?? false,
        note: null,
        mood: null,
        tagId: null,
      })
    }
    saveJSON(KEYS.sessions, sessions)
  }

  // Daily stats — merge take-the-max
  if (parsed.dailyStats?.length) {
    const stats = listDailyStats()
    const byDate = new Map(stats.map((s) => [s.date, s]))
    for (const ds of parsed.dailyStats) {
      const existing = byDate.get(ds.date)
      if (existing) {
        existing.totalPomodoros = Math.max(existing.totalPomodoros, ds.totalPomodoros)
        existing.totalWorkMinutes = Math.max(existing.totalWorkMinutes, ds.totalWorkMinutes)
      } else {
        const row = { date: ds.date, totalPomodoros: ds.totalPomodoros, totalWorkMinutes: ds.totalWorkMinutes }
        stats.push(row)
        byDate.set(ds.date, row)
      }
    }
    saveJSON(KEYS.dailyStats, stats)
  }

  return {
    success: true as const,
    imported: { tasks: parsed.tasks.length, sessions: parsed.sessions?.length ?? 0, skippedTaskTags },
  }
}
