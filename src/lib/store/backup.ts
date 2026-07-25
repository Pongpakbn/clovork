import { z } from "zod"
import { saveJSON, KEYS } from "./storage"
import { getSettings, getUserName, setUserName } from "./collections"
import type { Settings } from "./types"

export const CURRENT_IMPORT_VERSION = 1

const importSchema = z.object({
  version: z.number(),
  settings: z.record(z.string(), z.unknown()).optional(),
  userName: z.string().optional(),
})

export interface Backup {
  version: number
  exportedAt: string
  settings: Settings
  userName: string
}

export function exportAll(): Backup {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: getSettings(),
    userName: getUserName(),
  }
}

/**
 * Validate and merge a backup into local storage. The pure-timer backup only
 * carries settings + userName. Throws on invalid input.
 */
export function importAll(data: string): {
  success: true
  imported: { settings: boolean; userName: boolean }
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

  let importedSettings = false
  let importedUserName = false
  if (parsed.settings) {
    saveJSON(KEYS.settings, { ...getSettings(), ...parsed.settings })
    importedSettings = true
  }
  if (parsed.userName) {
    setUserName(parsed.userName)
    importedUserName = true
  }

  return {
    success: true as const,
    imported: { settings: importedSettings, userName: importedUserName },
  }
}
