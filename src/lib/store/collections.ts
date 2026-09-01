import { loadJSON, saveJSON, KEYS, getCustomBackgroundData, setCustomBackgroundData, clearCustomBackgroundData } from "./storage"
import { settingsSchema, type Settings } from "./types"

// ---------------------------------------------------------------------------
// Settings (the only persisted app state for the pure timer)
// ---------------------------------------------------------------------------

/**
 * Read and normalize stored settings. Corrupt individual fields fall back to
 * their defaults via the schema's `.catch()`s; a non-object blob is cleared
 * and full defaults are returned. An uploaded data-URL background (stored in
 * its own key) is merged back into the returned view so consumers can keep
 * reading `settings.customBackgroundUrl` uniformly.
 */
export function getSettings(): Settings {
  const parsed = loadJSON(KEYS.settings, settingsSchema, settingsSchema.parse({}))
  const uploaded = getCustomBackgroundData()
  return uploaded ? { ...parsed, customBackgroundUrl: uploaded } : parsed
}

/**
 * Merge a patch over the stored settings, normalize the result, and persist.
 * Throws when the write fails (e.g. storage quota) so callers can surface it.
 *
 * A data-URL `customBackgroundUrl` in the patch is diverted to the dedicated
 * background key — the settings blob itself only ever holds plain URLs, so
 * routine settings writes stay small. Saving any other URL clears the
 * uploaded one.
 */
export function updateSettings(patch: Partial<Settings>): Settings {
  const { customBackgroundUrl, ...rest } = patch
  if (customBackgroundUrl !== undefined) {
    if (customBackgroundUrl.startsWith("data:")) {
      setCustomBackgroundData(customBackgroundUrl)
    } else {
      clearCustomBackgroundData()
    }
  }

  const stored = loadJSON(KEYS.settings, settingsSchema, settingsSchema.parse({}))
  const urlForBlob =
    customBackgroundUrl === undefined ? stored.customBackgroundUrl
    : customBackgroundUrl.startsWith("data:") ? ""
    : customBackgroundUrl
  const next = settingsSchema.parse({ ...stored, ...rest, customBackgroundUrl: urlForBlob })

  if (!saveJSON(KEYS.settings, next)) {
    throw new Error("Couldn't save settings — browser storage is full or unavailable.")
  }
  return getSettings()
}
