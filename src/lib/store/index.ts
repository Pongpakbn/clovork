// Client data layer — browser-only replacement for the tRPC + Postgres backend.
export * from "./types"
export { qk } from "./query-keys"
export * as db from "./collections"
export * as statsLib from "./stats"
export * from "./achievements"
export * as backup from "./backup"
export {
  useSettingsQuery, useUserName, useColumns, useTasks, useTags, useTodaySessions,
  useAchievements, useTasksByDateRange, useSessionsByDateRange,
  useStatToday, useStatWeek, useStatStreak, useWeekReview, useTagDistribution,
  useStatMonth, useStatYear,
  useCreateTask, useMoveTask, useUpdateTask, useDeleteTask, useProcessRecurring,
  useStartSession, useCompleteSession, useAbandonSession, useAddSessionNote,
  useUpdateSettings, useUpdateUserName, useImportAll,
} from "./hooks"
