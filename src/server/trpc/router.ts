import { router } from "./context"
import { authRouter } from "./routers/auth"
import { tasksRouter } from "./routers/tasks"
import { sessionsRouter } from "./routers/sessions"
import { settingsRouter } from "./routers/settings"
import { columnsRouter } from "./routers/columns"
import { statsRouter } from "./routers/stats"
import { tagsRouter } from "./routers/tags"
import { templatesRouter } from "./routers/templates"
import { gardenRouter } from "./routers/garden"
import { achievementsRouter } from "./routers/achievements"
import { dataRouter } from "./routers/data"

export const appRouter = router({
  auth: authRouter,
  tasks: tasksRouter,
  sessions: sessionsRouter,
  settings: settingsRouter,
  columns: columnsRouter,
  stats: statsRouter,
  tags: tagsRouter,
  templates: templatesRouter,
  garden: gardenRouter,
  achievements: achievementsRouter,
  data: dataRouter,
})

export type AppRouter = typeof appRouter
