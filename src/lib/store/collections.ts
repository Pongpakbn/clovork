import { nanoid } from "nanoid"
import { z } from "zod"
import { loadJSON, saveJSON, KEYS } from "./storage"
import {
  columnSchema, taskSchema, sessionSchema, tagSchema, taskTagSchema,
  dailyStatSchema, defaultSettings, settingsPartialSchema,
  type Column, type Task, type Session, type SessionType, type Tag,
  type TaskTag, type DailyStat, type Settings, type Recurrence,
} from "./types"
import { checkAndUnlockAchievements, BADGES, type Badge } from "./achievements"
import { getLocalDateStr, startOfDay, endOfDay } from "@/lib/utils"

function nowIso(): string {
  return new Date().toISOString()
}

// ---------------------------------------------------------------------------
// Columns
// ---------------------------------------------------------------------------
function defaultColumns(): Column[] {
  return [
    { id: nanoid(), title: "Backlog", position: 0, color: "#6b7280" },
    { id: nanoid(), title: "To Do", position: 1, color: "#3b82f6" },
    { id: nanoid(), title: "In Progress", position: 2, color: "#f59e0b" },
    { id: nanoid(), title: "Done", position: 3, color: "#22c55e" },
  ]
}

export function listColumns(): Column[] {
  let cols = loadJSON<Column[]>(KEYS.columns, z.array(columnSchema), [])
  if (cols.length === 0) {
    cols = defaultColumns()
    saveJSON(KEYS.columns, cols)
  }
  return [...cols].sort((a, b) => a.position - b.position)
}

export function getFirstColumnId(): string | null {
  return listColumns()[0]?.id ?? null
}

// ---------------------------------------------------------------------------
// Tasks
// ---------------------------------------------------------------------------
export function listTasks(): Task[] {
  return loadJSON<Task[]>(KEYS.tasks, z.array(taskSchema), [])
    .sort((a, b) => a.position - b.position)
}
function saveTasks(tasks: Task[]): void {
  saveJSON(KEYS.tasks, tasks)
}

export function createTask(input: {
  title: string
  description?: string | null
  columnId: string
  position: number
  pomodorosEstimate?: number
  dueDate?: string | null
  recurrence?: Recurrence
}): Task {
  if (input.recurrence && input.recurrence !== "none") {
    const recurringCount = listTasks().filter((t) => t.recurrence !== "none").length
    if (recurringCount >= 20) throw new Error("Maximum 20 recurring tasks reached")
  }
  const ts = nowIso()
  const task: Task = {
    id: nanoid(),
    title: input.title,
    description: input.description ?? null,
    columnId: input.columnId,
    position: input.position,
    pomodorosEstimate: input.pomodorosEstimate ?? 1,
    pomodorosCompleted: 0,
    dueDate: input.dueDate ?? null,
    recurrence: input.recurrence ?? "none",
    createdAt: ts,
    updatedAt: ts,
  }
  const tasks = listTasks()
  tasks.push(task)
  saveTasks(tasks)
  return task
}

export function moveTask(input: { id: string; columnId: string; position: number }): Task | null {
  const tasks = listTasks()
  const t = tasks.find((x) => x.id === input.id)
  if (!t) return null
  t.columnId = input.columnId
  t.position = input.position
  t.updatedAt = nowIso()
  saveTasks(tasks)
  return t
}

export function updateTask(id: string, patch: Partial<Omit<Task, "id" | "createdAt">>): Task | null {
  const tasks = listTasks()
  const t = tasks.find((x) => x.id === id)
  if (!t) return null
  Object.assign(t, patch, { updatedAt: nowIso() })
  saveTasks(tasks)
  return t
}

export function deleteTask(id: string): void {
  saveTasks(listTasks().filter((t) => t.id !== id))
  saveJSON(KEYS.taskTags, listTaskTags().filter((tt) => tt.taskId !== id))
}

export function getTasksByDateRange(startDate: string, endDate: string): Task[] {
  return listTasks()
    .filter((t) => t.dueDate && t.dueDate >= startDate && t.dueDate <= endDate)
    .sort((a, b) => {
      if (a.dueDate !== b.dueDate) return a.dueDate! < b.dueDate! ? -1 : 1
      return a.position - b.position
    })
}

// Reset daily/weekly recurring tasks whose window has rolled over.
export function processRecurring(): { processed: number } {
  const now = new Date()
  const firstColumn = getFirstColumnId()
  if (!firstColumn) return { processed: 0 }
  const tasks = listTasks()
  let count = 0
  for (const t of tasks) {
    if (t.recurrence === "none") continue
    const updatedAt = new Date(t.updatedAt)
    const needsReset =
      t.recurrence === "daily" ? !isSameDay(updatedAt, now)
      : t.recurrence === "weekly" ? !isSameWeek(updatedAt, now)
      : false
    if (needsReset) {
      t.pomodorosCompleted = 0
      t.columnId = firstColumn
      t.updatedAt = nowIso()
      count++
    }
  }
  if (count > 0) saveTasks(tasks)
  return { processed: count }
}

function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}
function isSameWeek(a: Date, b: Date): boolean {
  const startOfWeek = (d: Date) => {
    const day = d.getDay()
    const diff = d.getDate() - day + (day === 0 ? -6 : 1)
    const s = new Date(d)
    s.setDate(diff)
    s.setHours(0, 0, 0, 0)
    return s
  }
  return startOfWeek(a).getTime() === startOfWeek(b).getTime()
}

// ---------------------------------------------------------------------------
// Tags + task↔tag links
// ---------------------------------------------------------------------------
export function listTags(): Tag[] {
  return loadJSON<Tag[]>(KEYS.tags, z.array(tagSchema), [])
}
function saveTags(tags: Tag[]): void {
  saveJSON(KEYS.tags, tags)
}
export function createTag(input: { name: string; color: string }): Tag {
  const tag: Tag = { id: nanoid(), name: input.name, color: input.color }
  const tags = listTags()
  tags.push(tag)
  saveTags(tags)
  return tag
}
export function deleteTag(id: string): void {
  saveTags(listTags().filter((t) => t.id !== id))
  saveJSON(KEYS.taskTags, listTaskTags().filter((tt) => tt.tagId !== id))
}

export function listTaskTags(): TaskTag[] {
  return loadJSON<TaskTag[]>(KEYS.taskTags, z.array(taskTagSchema), [])
}
export function getTagsForTask(taskId: string): Pick<Tag, "id" | "name" | "color">[] {
  const ids = new Set(listTaskTags().filter((tt) => tt.taskId === taskId).map((tt) => tt.tagId))
  return listTags()
    .filter((t) => ids.has(t.id))
    .map((t) => ({ id: t.id, name: t.name, color: t.color }))
}
export function setTagsForTask(taskId: string, tagIds: string[]): void {
  const rest = listTaskTags().filter((tt) => tt.taskId !== taskId)
  for (const tagId of tagIds) rest.push({ taskId, tagId })
  saveJSON(KEYS.taskTags, rest)
}

// ---------------------------------------------------------------------------
// Sessions + daily stats (the central write path)
// ---------------------------------------------------------------------------
export function listSessions(): Session[] {
  return loadJSON<Session[]>(KEYS.sessions, z.array(sessionSchema), [])
    .sort((a, b) => (a.startedAt < b.startedAt ? -1 : a.startedAt > b.startedAt ? 1 : 0))
}
function saveSessions(sessions: Session[]): void {
  saveJSON(KEYS.sessions, sessions)
}

export function startSession(input: {
  taskId?: string | null
  type: SessionType
  durationMinutes: number
  tagId?: string | null
}): Session {
  const session: Session = {
    id: nanoid(),
    taskId: input.taskId ?? null,
    tagId: input.tagId ?? null,
    type: input.type,
    durationMinutes: input.durationMinutes,
    startedAt: nowIso(),
    completedAt: null,
    completed: false,
    note: null,
    mood: null,
  }
  const sessions = listSessions()
  sessions.push(session)
  saveSessions(sessions)
  return session
}

/**
 * Mark a session complete and apply the same invariants the server enforced in
 * a single transaction: for work sessions, bump the linked task's
 * pomodorosCompleted, upsert the daily aggregate, then run achievement checks.
 * Returns the freshly-unlocked badges so the UI can toast them.
 */
export function completeSession(id: string): { session: Session | null; earnedBadges: Badge[] } {
  const sessions = listSessions()
  const session = sessions.find((s) => s.id === id)
  if (!session) return { session: null, earnedBadges: [] }
  if (session.completed) return { session, earnedBadges: [] }

  const now = nowIso()
  session.completed = true
  session.completedAt = now

  if (session.type === "work") {
    if (session.taskId) {
      const tasks = listTasks()
      const t = tasks.find((x) => x.id === session.taskId)
      if (t) {
        t.pomodorosCompleted += 1
        t.updatedAt = now
        saveTasks(tasks)
      }
    }
    const today = getLocalDateStr(new Date(now))
    const stats = listDailyStats()
    const row = stats.find((s) => s.date === today)
    if (row) {
      row.totalPomodoros += 1
      row.totalWorkMinutes += session.durationMinutes
    } else {
      stats.push({ date: today, totalPomodoros: 1, totalWorkMinutes: session.durationMinutes })
    }
    saveDailyStats(stats)
  }
  saveSessions(sessions)

  let earnedBadges: Badge[] = []
  if (session.type === "work") {
    const newIds = checkAndUnlockAchievements()
    earnedBadges = newIds.map((id) => BADGES.find((b) => b.id === id)!).filter(Boolean)
  }
  return { session, earnedBadges }
}

export function abandonSession(id: string): void {
  saveSessions(listSessions().filter((s) => s.id !== id))
}

export function addSessionNote(id: string, note?: string | null, mood?: string | null): void {
  const sessions = listSessions()
  const s = sessions.find((x) => x.id === id)
  if (!s) return
  s.note = note ?? null
  s.mood = mood ?? null
  saveSessions(sessions)
}

export function listTodaySessions(): Session[] {
  const start = startOfDay(new Date()).getTime()
  const nextDay = start + 24 * 60 * 60 * 1000
  return listSessions().filter((s) => {
    const t = new Date(s.startedAt).getTime()
    return t >= start && t < nextDay
  })
}

export function getSessionsByDateRange(startDate: string, endDate: string) {
  const start = startOfDay(new Date(startDate)).getTime()
  const end = endOfDay(new Date(endDate)).getTime()
  return listSessions()
    .filter((s) => {
      const t = new Date(s.startedAt).getTime()
      return s.completed && t >= start && t <= end
    })
    .map((s) => ({
      id: s.id,
      type: s.type,
      durationMinutes: s.durationMinutes,
      completed: s.completed,
      startedAt: s.startedAt,
      completedAt: s.completedAt,
      taskId: s.taskId,
    }))
}

// ---------------------------------------------------------------------------
// Daily stats
// ---------------------------------------------------------------------------
export function listDailyStats(): DailyStat[] {
  return loadJSON<DailyStat[]>(KEYS.dailyStats, z.array(dailyStatSchema), [])
}
function saveDailyStats(stats: DailyStat[]): void {
  saveJSON(KEYS.dailyStats, stats)
}

// ---------------------------------------------------------------------------
// Settings + user name
// ---------------------------------------------------------------------------
export function getSettings(): Settings {
  const stored = loadJSON<Partial<Settings>>(KEYS.settings, settingsPartialSchema, {})
  return { ...defaultSettings(), ...(stored as Partial<Settings>) }
}

export function updateSettings(patch: Partial<Settings>): Settings {
  const next = { ...getSettings(), ...patch }
  saveJSON(KEYS.settings, next)
  return next
}

export function getUserName(): string {
  const stored = loadJSON<string>(KEYS.userName, z.string(), "")
  return stored || "Friend"
}

export function setUserName(name: string): void {
  saveJSON(KEYS.userName, (name || "").trim())
}
