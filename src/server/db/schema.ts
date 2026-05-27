import { pgTable, text, integer, boolean, timestamp, doublePrecision, index, uniqueIndex } from "drizzle-orm/pg-core"
import { relations } from "drizzle-orm"

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  password: text("password").notNull(),
  name: text("name"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
})

export const tasks = pgTable("tasks", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id),
  title: text("title").notNull(),
  description: text("description"),
  columnId: text("column_id").notNull(),
  position: doublePrecision("position").notNull(),
  pomodorosEstimate: integer("pomodoros_estimate").default(1),
  pomodorosCompleted: integer("pomodoros_completed").default(0),
  dueDate: text("due_date"),
  recurrence: text("recurrence", { enum: ["none", "daily", "weekly"] }).default("none"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
}, (table) => [
  index("tasks_user_id_idx").on(table.userId),
  index("tasks_column_id_idx").on(table.columnId),
])

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id),
  taskId: text("task_id").references(() => tasks.id, { onDelete: "set null" }),
  type: text("type", { enum: ["work", "short_break", "long_break"] }).notNull(),
  durationMinutes: integer("duration_minutes").notNull(),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  completed: boolean("completed").default(false).notNull(),
  note: text("note"),
  mood: text("mood"),
  tagId: text("tag_id").references(() => tags.id, { onDelete: "set null" }),
}, (table) => [
  index("sessions_user_id_idx").on(table.userId),
  index("sessions_task_id_idx").on(table.taskId),
  index("sessions_started_at_idx").on(table.startedAt),
  index("sessions_tag_id_idx").on(table.tagId),
  index("sessions_user_started_idx").on(table.userId, table.startedAt),
])

export const settings = pgTable("settings", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id).unique(),
  workDuration: integer("work_duration").default(25),
  shortBreakDuration: integer("short_break_duration").default(5),
  longBreakDuration: integer("long_break_duration").default(15),
  sessionsBeforeLongBreak: integer("sessions_before_long_break").default(4),
  theme: text("theme", { enum: ["light", "dark", "system"] }).default("system").notNull(),
  timerTheme: text("timer_theme", {
    enum: ["default", "midnight", "sakura", "forest", "ocean", "sunset", "seasonal"]
  }).default("default").notNull(),
  lofiEnabled: boolean("lofi_enabled").default(false),
  lofiVolume: integer("lofi_volume").default(50),
  rainEnabled: boolean("rain_enabled").default(false),
  rainVolume: integer("rain_volume").default(50),
  cafeEnabled: boolean("cafe_enabled").default(false),
  cafeVolume: integer("cafe_volume").default(50),
  fireEnabled: boolean("fire_enabled").default(false),
  fireVolume: integer("fire_volume").default(50),
  dailyPomodoroGoal: integer("daily_pomodoro_goal").default(8),
  weeklyPomodoroGoal: integer("weekly_pomodoro_goal").default(40),
  alarmSound: text("alarm_sound").default("chime"),
  backgroundId: text("background_id").default("cozy-room"),
  customBackgroundUrl: text("custom_background_url"),
  autoStartTimer: boolean("auto_start_timer").default(false),
  notificationsEnabled: boolean("notifications_enabled").default(true),
  notifyWorkComplete: boolean("notify_work_complete").default(true),
  notifyBreakComplete: boolean("notify_break_complete").default(true),
  notifyIdleReminder: boolean("notify_idle_reminder").default(true),
  clockFormat: text("clock_format", { enum: ["12h", "24h"] }).default("24h"),
  sessionNoteFrequency: text("session_note_frequency", { enum: ["off", "occasionally", "always"] }).default("occasionally"),
  mascot: text("mascot").default("mario_yoshi"),
  customMascotUrl: text("custom_mascot_url"),
  autoBreathingAfterBreak: boolean("auto_breathing_after_break").default(false),
})

export const columns = pgTable("columns", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id),
  title: text("title").notNull(),
  position: integer("position").notNull(),

  color: text("color"),
}, (table) => [
  index("columns_user_id_idx").on(table.userId),
])

export const dailyStats = pgTable("daily_stats", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id),
  date: text("date").notNull(),
  totalPomodoros: integer("total_pomodoros").default(0).notNull(),
  totalWorkMinutes: integer("total_work_minutes").default(0).notNull(),
}, (table) => [
  index("daily_stats_user_id_idx").on(table.userId),
  index("daily_stats_date_idx").on(table.date),
])

export const tags = pgTable("tags", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id),
  name: text("name").notNull(),
  color: text("color").notNull(),
}, (table) => [
  index("tags_user_id_idx").on(table.userId),
])

export const taskTags = pgTable("task_tags", {
  taskId: text("task_id").notNull().references(() => tasks.id, { onDelete: "cascade" }),
  tagId: text("tag_id").notNull().references(() => tags.id, { onDelete: "cascade" }),
}, (table) => [
  uniqueIndex("task_tags_unique_idx").on(table.taskId, table.tagId),
])

export const achievements = pgTable("achievements", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id),
  badgeId: text("badge_id").notNull(),
  unlockedAt: timestamp("unlocked_at", { withTimezone: true }).notNull(),
}, (table) => [
  index("achievements_user_id_idx").on(table.userId),
  uniqueIndex("achievements_user_badge_idx").on(table.userId, table.badgeId),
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

export const achievementsRelations = relations(achievements, ({ one }) => ({
  user: one(users, { fields: [achievements.userId], references: [users.id] }),
}))
