import { loadJSON, saveJSON, KEYS, getCustomBackgroundData, setCustomBackgroundData, clearCustomBackgroundData } from "./storage"
import { settingsSchema, type Settings } from "./types"
import { LEGACY_UPLOAD_REF } from "@/lib/media-blob-store"

// ---------------------------------------------------------------------------
// Settings (the only persisted app state for the pure timer)
// ---------------------------------------------------------------------------

// An upload used to be "custom" plus a marker in customBackgroundUrl. Uploads are now chosen by
// backgroundId like any other background, which leaves customBackgroundUrl to pasted links.
function adoptLegacyUpload(settings: Settings): Settings {
  if (settings.customBackgroundUrl !== LEGACY_UPLOAD_REF) return settings
  return {
    ...settings,
    backgroundId: settings.backgroundId === "custom" ? LEGACY_UPLOAD_REF : settings.backgroundId,
    customBackgroundUrl: "",
  }
}

const loadStoredSettings = (): Settings =>
  adoptLegacyUpload(loadJSON(KEYS.settings, settingsSchema, settingsSchema.parse({})))

/**
 * Read and normalize stored settings. Corrupt individual fields fall back to
 * their defaults via the schema's `.catch()`s; a non-object blob is cleared
 * and full defaults are returned. An uploaded data-URL background (stored in
 * its own key) is merged back into the returned view so consumers can keep
 * reading `settings.customBackgroundUrl` uniformly.
 */
export function getSettings(): Settings {
  const parsed = loadStoredSettings()
  const uploaded = getCustomBackgroundData()
  return uploaded ? { ...parsed, customBackgroundUrl: uploaded } : parsed
}

/**
 * Merge a patch over the stored settings, normalize the result, and persist.
 * Throws when the write fails (e.g. storage quota) so callers can surface it.
 *
 * Write order matters: the small settings blob goes first (if it fails,
 * nothing was written); the large background key goes after, and its failure
 * reverts the blob so the two keys never disagree.
 *
 * A data-URL `customBackgroundUrl` in the patch is diverted to the dedicated
 * background key — the settings blob itself only ever holds plain URLs, so
 * routine settings writes stay small. Saving any other URL clears the
 * uploaded one.
 */
export function updateSettings(patch: Partial<Settings>): Settings {
  const { customBackgroundUrl, ...rest } = patch

  const stored = loadStoredSettings()
  const urlForBlob =
    customBackgroundUrl === undefined ? stored.customBackgroundUrl
    : customBackgroundUrl.startsWith("data:") ? ""
    : customBackgroundUrl
  const next = settingsSchema.parse({ ...stored, ...rest, customBackgroundUrl: urlForBlob })

  if (!saveJSON(KEYS.settings, next)) {
    throw new Error("Couldn't save settings — browser storage is full or unavailable.")
  }

  if (customBackgroundUrl !== undefined) {
    try {
      if (customBackgroundUrl.startsWith("data:")) {
        setCustomBackgroundData(customBackgroundUrl)
      } else {
        clearCustomBackgroundData()
      }
    } catch (e) {
      // Roll the blob back so it doesn't reference a background that was
      // never saved (getSettings merges the stored key over the blob's URL).
      saveJSON(KEYS.settings, stored)
      throw e
    }
  }

  return getSettings()
}
