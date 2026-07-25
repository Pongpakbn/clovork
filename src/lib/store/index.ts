// Client data layer — browser-only. The pure timer persists only settings
// and the user name; everything else (tasks, sessions, stats, achievements)
// has been removed.
export type { Settings } from "./types"
export { defaultSettings } from "./types"
export { qk } from "./query-keys"
export * as db from "./collections"
export * as backup from "./backup"
export {
  useSettingsQuery, useUserName,
  useUpdateSettings, useUpdateUserName, useImportAll,
} from "./hooks"
