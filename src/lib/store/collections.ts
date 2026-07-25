import { z } from "zod"
import { loadJSON, saveJSON, KEYS } from "./storage"
import { defaultSettings, type Settings } from "./types"

const settingsPartialSchema = z.record(z.string(), z.unknown())

// ---------------------------------------------------------------------------
// Settings + user name (the only persisted app state for the pure timer)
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
