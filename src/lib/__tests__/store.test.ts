import { describe, it, expect, beforeEach, afterEach } from "vitest"
import { getSettings, updateSettings } from "@/lib/store/collections"
import { DEFAULT_SETTINGS } from "@/lib/defaults"
import { KEYS, clearAllClovorkData } from "@/lib/store/storage"

describe("getSettings", () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it("returns defaults when nothing is stored", () => {
    expect(getSettings()).toEqual({ ...DEFAULT_SETTINGS })
  })

  it("returns stored values over defaults", () => {
    localStorage.setItem(KEYS.settings, JSON.stringify({ workDuration: 50, rainEnabled: true }))
    const s = getSettings()
    expect(s.workDuration).toBe(50)
    expect(s.rainEnabled).toBe(true)
    expect(s.shortBreakDuration).toBe(DEFAULT_SETTINGS.shortBreakDuration)
  })

  it("falls back per-field on corrupt values instead of poisoning the blob", () => {
    localStorage.setItem(KEYS.settings, JSON.stringify({ workDuration: "abc", sessionsBeforeLongBreak: 0 }))
    const s = getSettings()
    expect(s.workDuration).toBe(DEFAULT_SETTINGS.workDuration)
    expect(s.sessionsBeforeLongBreak).toBe(DEFAULT_SETTINGS.sessionsBeforeLongBreak)
  })

  it("falls back per-field on out-of-range values", () => {
    localStorage.setItem(KEYS.settings, JSON.stringify({ workDuration: 9999, masterVolume: -5, alarmVolume: 999 }))
    const s = getSettings()
    expect(s.workDuration).toBe(DEFAULT_SETTINGS.workDuration)
    expect(s.masterVolume).toBe(DEFAULT_SETTINGS.masterVolume)
    expect(s.alarmVolume).toBe(DEFAULT_SETTINGS.alarmVolume)
  })

  it("falls back for an unknown enum value", () => {
    localStorage.setItem(KEYS.settings, JSON.stringify({ alarmSound: "airhorn", timerTheme: "neon" }))
    const s = getSettings()
    expect(s.alarmSound).toBe(DEFAULT_SETTINGS.alarmSound)
    expect(s.timerTheme).toBe(DEFAULT_SETTINGS.timerTheme)
  })

  it("clears and returns defaults when the blob is not an object", () => {
    localStorage.setItem(KEYS.settings, "42")
    expect(getSettings()).toEqual({ ...DEFAULT_SETTINGS })
    expect(localStorage.getItem(KEYS.settings)).toBeNull()
  })
})

describe("updateSettings", () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it("merges a patch over the stored settings and persists", () => {
    updateSettings({ workDuration: 40 })
    expect(getSettings().workDuration).toBe(40)
    updateSettings({ rainEnabled: true })
    const s = getSettings()
    expect(s.workDuration).toBe(40)
    expect(s.rainEnabled).toBe(true)
  })

  it("normalizes an invalid patch value instead of persisting it", () => {
    updateSettings({ workDuration: Number.NaN })
    expect(getSettings().workDuration).toBe(DEFAULT_SETTINGS.workDuration)
  })

  it("strips unknown keys", () => {
    updateSettings({ bogusKey: "x" } as never)
    expect(localStorage.getItem(KEYS.settings)).not.toContain("bogusKey")
  })

  it("throws when the write fails (quota) so callers can surface it", () => {
    const origSetItem = localStorage.setItem.bind(localStorage)
    localStorage.setItem = () => {
      throw new DOMException("quota exceeded", "QuotaExceededError")
    }
    try {
      expect(() => updateSettings({ workDuration: 30 })).toThrow()
    } finally {
      localStorage.setItem = origSetItem
    }
  })
})

describe("custom background diversion", () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it("a file uploaded before several were supported stays the background", () => {
    localStorage.setItem(KEYS.settings, JSON.stringify({ backgroundId: "custom", customBackgroundUrl: "idb:uploaded-background" }))
    expect(getSettings()).toMatchObject({ backgroundId: "idb:uploaded-background", customBackgroundUrl: "" })
    updateSettings({ workDuration: 40 })
    expect(getSettings()).toMatchObject({ workDuration: 40, backgroundId: "idb:uploaded-background", customBackgroundUrl: "" })
  })

  it("an old upload that wasn't in use doesn't replace the chosen background", () => {
    localStorage.setItem(KEYS.settings, JSON.stringify({ backgroundId: "library", customBackgroundUrl: "idb:uploaded-background" }))
    expect(getSettings()).toMatchObject({ backgroundId: "library", customBackgroundUrl: "" })
  })

  it("stores data URLs in the dedicated key, keeping the settings blob small", () => {
    const dataUrl = "data:image/png;base64,AAAA"
    updateSettings({ backgroundId: "custom", customBackgroundUrl: dataUrl })

    expect(localStorage.getItem(KEYS.customBackground)).toBe(JSON.stringify(dataUrl))
    const blob = JSON.parse(localStorage.getItem(KEYS.settings) ?? "{}")
    expect(blob.customBackgroundUrl).toBe("")

    // The merged view still exposes the data URL transparently.
    const s = getSettings()
    expect(s.customBackgroundUrl).toBe(dataUrl)
    expect(s.backgroundId).toBe("custom")
  })

  it("saving a plain URL clears the uploaded data", () => {
    updateSettings({ customBackgroundUrl: "data:image/png;base64,AAAA" })
    updateSettings({ customBackgroundUrl: "https://example.com/bg.jpg" })

    expect(localStorage.getItem(KEYS.customBackground)).toBeNull()
    expect(getSettings().customBackgroundUrl).toBe("https://example.com/bg.jpg")
  })
})

describe("extractEmbeddedCustomBackground", () => {
  it("moves an embedded data URL out of the settings blob once", async () => {
    const { extractEmbeddedCustomBackground } = await import("@/lib/migrate-storage")

    localStorage.setItem(KEYS.settings, JSON.stringify({
      workDuration: 30,
      customBackgroundUrl: "data:image/png;base64,BBBB",
    }))
    extractEmbeddedCustomBackground()

    expect(localStorage.getItem(KEYS.customBackground)).toBe(JSON.stringify("data:image/png;base64,BBBB"))
    const blob = JSON.parse(localStorage.getItem(KEYS.settings) ?? "{}")
    expect(blob.customBackgroundUrl).toBe("")
    expect(blob.workDuration).toBe(30)

    // Second run is a no-op even if a new data URL lands in the blob.
    localStorage.setItem(KEYS.settings, JSON.stringify({ customBackgroundUrl: "data:image/png;base64,CCCC" }))
    extractEmbeddedCustomBackground()
    expect(localStorage.getItem(KEYS.customBackground)).toBe(JSON.stringify("data:image/png;base64,BBBB"))
  })
})

describe("migratePoromodoKeys", () => {
  afterEach(() => {
    localStorage.clear()
  })

  it("renames old keys once and never again", async () => {
    const { migratePoromodoKeys } = await import("@/lib/migrate-storage")
    localStorage.setItem("poromodo_display_style", "flip")
    localStorage.setItem("poromodo_timer_state", '{"mode":"work"}')

    migratePoromodoKeys()
    expect(localStorage.getItem("clovork_display_style")).toBe("flip")
    expect(localStorage.getItem("clovork_timer_state")).toBe('{"mode":"work"}')
    expect(localStorage.getItem("poromodo_display_style")).toBeNull()

    // A later change to an old-style key is NOT migrated again.
    localStorage.setItem("poromodo_display_style", "circle")
    migratePoromodoKeys()
    expect(localStorage.getItem("clovork_display_style")).toBe("flip")
  })
})

describe("clearAllClovorkData", () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it("removes every clovork_* key and leaves foreign keys alone", () => {
    for (const key of Object.values(KEYS)) {
      localStorage.setItem(key, "x")
    }
    // A clovork_-prefixed key that drifted outside the KEYS registry must
    // still go — the sweep is by prefix, not by registry membership.
    localStorage.setItem("clovork_rogue_migration_flag", "x")
    localStorage.setItem("someone_elses_key", "keep me")

    clearAllClovorkData()

    for (const key of Object.values(KEYS)) {
      expect(localStorage.getItem(key)).toBeNull()
    }
    expect(localStorage.getItem("clovork_rogue_migration_flag")).toBeNull()
    expect(localStorage.getItem("someone_elses_key")).toBe("keep me")
  })
})
