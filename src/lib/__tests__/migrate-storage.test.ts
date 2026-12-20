import { describe, it, expect, beforeEach, vi } from "vitest"
import { migratePoromodoKeys, runBootMigrations } from "@/lib/migrate-storage"
import { KEYS } from "@/lib/store/storage"

function seedPoromodoKeys() {
  localStorage.setItem("poromodo_display_style", "flip")
  localStorage.setItem("poromodo_onboarded", "true")
  localStorage.setItem("poromodo_completed_sessions", "3")
  localStorage.setItem(
    "poromodo_timer_state",
    JSON.stringify({ mode: "work", isRunning: false, startTime: 0, baseTimeRemaining: 300 })
  )
}

describe("migratePoromodoKeys", () => {
  beforeEach(() => {
    localStorage.clear()
    seedPoromodoKeys()
  })

  it("renames poromodo_* keys to clovork_* and sets the flag", () => {
    migratePoromodoKeys()

    expect(localStorage.getItem(KEYS.displayStyle)).toBe("flip")
    expect(localStorage.getItem(KEYS.onboarded)).toBe("true")
    expect(localStorage.getItem(KEYS.completedSessions)).toBe("3")
    expect(JSON.parse(localStorage.getItem(KEYS.timerState)!)).toMatchObject({ mode: "work" })
    expect(localStorage.getItem(KEYS.storageMigrated)).toBe("1")
    expect(localStorage.getItem("poromodo_display_style")).toBeNull()
    expect(localStorage.getItem("poromodo_timer_state")).toBeNull()
  })

  it("doesn't propagate a storage failure and retries on the next call", () => {
    // Quota-exceeded on the very first write of the migration
    const spy = vi.spyOn(localStorage, "setItem").mockImplementation((key) => {
      if (key === KEYS.displayStyle) throw new Error("QuotaExceededError")
    })

    expect(() => migratePoromodoKeys()).not.toThrow()
    // The flag must stay unset so the next boot retries
    expect(localStorage.getItem(KEYS.storageMigrated)).toBeNull()
    // The old key is intact — nothing was half-moved
    expect(localStorage.getItem("poromodo_display_style")).toBe("flip")

    spy.mockRestore()
    migratePoromodoKeys()
    expect(localStorage.getItem(KEYS.displayStyle)).toBe("flip")
    expect(localStorage.getItem(KEYS.storageMigrated)).toBe("1")
  })

  it("is a no-op once the flag is set", () => {
    migratePoromodoKeys()
    localStorage.setItem(KEYS.displayStyle, "changed-later")
    migratePoromodoKeys()
    expect(localStorage.getItem(KEYS.displayStyle)).toBe("changed-later")
  })
})

describe("runBootMigrations", () => {
  beforeEach(() => {
    localStorage.clear()
    seedPoromodoKeys()
  })

  it("survives storage that throws on every write, leaving flags unset", () => {
    const spy = vi
      .spyOn(localStorage, "setItem")
      .mockImplementation(() => { throw new Error("QuotaExceededError") })

    // This runs above every error boundary at boot — it must never throw
    expect(() => runBootMigrations()).not.toThrow()
    expect(localStorage.getItem(KEYS.storageMigrated)).toBeNull()
    expect(localStorage.getItem(KEYS.bgExtracted)).toBeNull()

    spy.mockRestore()
    // And once storage recovers, the next boot completes both migrations
    runBootMigrations()
    expect(localStorage.getItem(KEYS.storageMigrated)).toBe("1")
    expect(localStorage.getItem(KEYS.bgExtracted)).toBe("1")
  })
})

import { adoptBottomBarSkin } from "@/lib/migrate-storage"
import { KEYS as STORE_KEYS } from "@/lib/store/storage"

describe("adoptBottomBarSkin", () => {
  it("switches a saved skin to the bottom bar once, then leaves later choices alone", () => {
    localStorage.clear()
    localStorage.setItem(STORE_KEYS.settings, JSON.stringify({ playerSkin: "spotify", rainEnabled: true }))
    adoptBottomBarSkin()
    expect(JSON.parse(localStorage.getItem(STORE_KEYS.settings)!)).toMatchObject({ playerSkin: "dock", rainEnabled: true })
    localStorage.setItem(STORE_KEYS.settings, JSON.stringify({ playerSkin: "island" }))
    adoptBottomBarSkin()
    expect(JSON.parse(localStorage.getItem(STORE_KEYS.settings)!).playerSkin).toBe("island")
  })
})
