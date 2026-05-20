import { sqliteTable, text, integer, real, index } from "drizzle-orm/sqlite-core"
import { relations } from "drizzle-orm"

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  password: text("password").notNull(),
  name: text("name"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
})

export const tasks = sqliteTable("tasks", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id),
  title: text("title").notNull(),
  description: text("description"),
  columnId: text("column_id").notNull(),
  position: real("position").notNull(),
  pomodorosEstimate: integer("pomodoros_estimate").default(1),
  pomodorosCompleted: integer("pomodoros_completed").default(0),
  dueDate: text("due_date"),
  recurrence: text("recurrence", { enum: ["none", "daily", "weekly"] }).default("none"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
}, (table) => [
  index("tasks_user_id_idx").on(table.userId),
  index("tasks_column_id_idx").on(table.columnId),
])

export const sessions = sqliteTable("sessions", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id),
  taskId: text("task_id").references(() => tasks.id, { onDelete: "cascade" }),
  type: text("type", { enum: ["work", "short_break", "long_break"] }).notNull(),
  durationMinutes: integer("duration_minutes").notNull(),
  startedAt: integer("started_at", { mode: "timestamp" }).notNull(),
  completedAt: integer("completed_at", { mode: "timestamp" }),
  completed: integer("completed", { mode: "boolean" }).default(false).notNull(),
  note: text("note"),
  mood: text("mood"),
  tagId: text("tag_id").references(() => tags.id, { onDelete: "set null" }),
}, (table) => [
  index("sessions_user_id_idx").on(table.userId),
  index("sessions_task_id_idx").on(table.taskId),
  index("sessions_started_at_idx").on(table.startedAt),
  index("sessions_tag_id_idx").on(table.tagId),
])

export const settings = sqliteTable("settings", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id),
  workDuration: integer("work_duration").default(25),
  shortBreakDuration: integer("short_break_duration").default(5),
  longBreakDuration: integer("long_break_duration").default(15),
  sessionsBeforeLongBreak: integer("sessions_before_long_break").default(4),
  theme: text("theme", { enum: ["light", "dark", "system"] }).default("system").notNull(),
  timerTheme: text("timer_theme", {
    enum: ["default", "midnight", "sakura", "forest", "ocean", "sunset", "seasonal"]
  }).default("default").notNull(),
  lofiEnabled: integer("lofi_enabled", { mode: "boolean" }).default(false),
  lofiVolume: integer("lofi_volume").default(50),
  rainEnabled: integer("rain_enabled", { mode: "boolean" }).default(false),
  rainVolume: integer("rain_volume").default(50),
  cafeEnabled: integer("cafe_enabled", { mode: "boolean" }).default(false),
  cafeVolume: integer("cafe_volume").default(50),
  fireEnabled: integer("fire_enabled", { mode: "boolean" }).default(false),
  fireVolume: integer("fire_volume").default(50),
  dailyPomodoroGoal: integer("daily_pomodoro_goal").default(8),
  weeklyPomodoroGoal: integer("weekly_pomodoro_goal").default(40),
  alarmSound: text("alarm_sound").default("chime"),
  backgroundId: text("background_id").default("cozy-room"),
  customBackgroundUrl: text("custom_background_url"),
  autoStartTimer: integer("auto_start_timer", { mode: "boolean" }).default(false),
  notificationsEnabled: integer("notifications_enabled", { mode: "boolean" }).default(true),
  notifyWorkComplete: integer("notify_work_complete", { mode: "boolean" }).default(true),
  notifyBreakComplete: integer("notify_break_complete", { mode: "boolean" }).default(true),
  notifyIdleReminder: integer("notify_idle_reminder", { mode: "boolean" }).default(true),
  clockFormat: text("clock_format", { enum: ["12h", "24h"] }).default("24h"),
})

export const columns = sqliteTable("columns", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id),
  title: text("title").notNull(),
  position: integer("position").notNull(),
  color: text("color"),
}, (table) => [
  index("columns_user_id_idx").on(table.userId),
])

export const dailyStats = sqliteTable("daily_stats", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id),
  date: text("date").notNull(),
  totalPomodoros: integer("total_pomodoros").default(0).notNull(),
  totalWorkMinutes: integer("total_work_minutes").default(0).notNull(),
}, (table) => [
  index("daily_stats_user_id_idx").on(table.userId),
  index("daily_stats_date_idx").on(table.date),
])

export const tags = sqliteTable("tags", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id),
  name: text("name").notNull(),
  color: text("color").notNull(),
})

export const taskTags = sqliteTable("task_tags", {
  taskId: text("task_id").notNull().references(() => tasks.id, { onDelete: "cascade" }),
  tagId: text("tag_id").notNull().references(() => tags.id, { onDelete: "cascade" }),
})

export const templates = sqliteTable("templates", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id),
  name: text("name").notNull(),
  type: text("type", { enum: ["work", "short_break", "long_break"] }).notNull(),
  durationMinutes: integer("duration_minutes").notNull(),
  taskId: text("task_id").references(() => tasks.id, { onDelete: "set null" }),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
}, (table) => [
  index("templates_user_id_idx").on(table.userId),
])

export const plants = sqliteTable("plants", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id),
  type: text("type", { enum: ["tree", "flower", "bush", "succulent"] }).notNull(),
  plantedAt: integer("planted_at", { mode: "timestamp" }).notNull(),
  wateredAt: integer("watered_at", { mode: "timestamp" }).notNull(),
  stage: integer("stage").default(1).notNull(),
  position: integer("position").notNull(),
}, (table) => [
  index("plants_user_id_idx").on(table.userId),
])

export const achievements = sqliteTable("achievements", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id),
  badgeId: text("badge_id").notNull(),
  unlockedAt: integer("unlocked_at", { mode: "timestamp" }).notNull(),
}, (table) => [
  index("achievements_user_id_idx").on(table.userId),
])

export const taskTagsRelations = relations(taskTags, ({ one }) => ({
  task: one(tasks, { fields: [taskTags.taskId], references: [tasks.id] }),
  tag: one(tags, { fields: [taskTags.tagId], references: [tags.id] }),
}))

export const usersRelations = relations(users, ({ many }) => ({
  tasks: many(tasks),
  sessions: many(sessions),
  settings: many(settings),
  columns: many(columns),
  dailyStats: many(dailyStats),
  tags: many(tags),
  templates: many(templates),
  plants: many(plants),
  achievements: many(achievements),
}))

export const tasksRelations = relations(tasks, ({ one, many }) => ({
  user: one(users, { fields: [tasks.userId], references: [users.id] }),
  sessions: many(sessions),
  taskTags: many(taskTags),
}))

export const tagsRelations = relations(tags, ({ one, many }) => ({
  user: one(users, { fields: [tags.userId], references: [users.id] }),
  taskTags: many(taskTags),
}))

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, { fields: [sessions.userId], references: [users.id] }),
  task: one(tasks, { fields: [sessions.taskId], references: [tasks.id] }),
  tag: one(tags, { fields: [sessions.tagId], references: [tags.id] }),
}))

export const settingsRelations = relations(settings, ({ one }) => ({
  user: one(users, { fields: [settings.userId], references: [users.id] }),
}))

export const columnsRelations = relations(columns, ({ one }) => ({
  user: one(users, { fields: [columns.userId], references: [users.id] }),
}))

export const dailyStatsRelations = relations(dailyStats, ({ one }) => ({
  user: one(users, { fields: [dailyStats.userId], references: [users.id] }),
}))

export const templatesRelations = relations(templates, ({ one }) => ({
  user: one(users, { fields: [templates.userId], references: [users.id] }),
  task: one(tasks, { fields: [templates.taskId], references: [tasks.id] }),
}))

export const plantsRelations = relations(plants, ({ one }) => ({
  user: one(users, { fields: [plants.userId], references: [users.id] }),
}))

export const achievementsRelations = relations(achievements, ({ one }) => ({
  user: one(users, { fields: [achievements.userId], references: [users.id] }),
}))
