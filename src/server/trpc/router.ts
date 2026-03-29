import { router } from "./context"
import { authRouter } from "./routers/auth"
import { tasksRouter } from "./routers/tasks"
import { sessionsRouter } from "./routers/sessions"
import { settingsRouter } from "./routers/settings"
import { columnsRouter } from "./routers/columns"
import { statsRouter } from "./routers/stats"
import { tagsRouter } from "./routers/tags"

export const appRouter = router({
  auth: authRouter,
  tasks: tasksRouter,
  sessions: sessionsRouter,
  settings: settingsRouter,
  columns: columnsRouter,
  stats: statsRouter,
  tags: tagsRouter,
})

export type AppRouter = typeof appRouter
