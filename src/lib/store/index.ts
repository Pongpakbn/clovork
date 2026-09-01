// Client data layer — browser-only. The pure timer persists only settings;
// everything else (tasks, sessions, stats, achievements, user name) has been
// removed.
export type { Settings } from "./types"
export { qk } from "./query-keys"
export * as db from "./collections"
export { useSettingsQuery } from "./hooks"
