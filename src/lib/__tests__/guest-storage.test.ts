import { describe, it, expect, beforeEach } from "vitest"
import {
  getGuestSessions,
  saveGuestSession,
  completeGuestSession,
  getGuestCompletedCount,
  clearGuestData,
  isGuestCtaDismissed,
  dismissGuestCta,
} from "@/lib/guest-storage"

describe("guest-storage", () => {
  beforeEach(() => {
    localStorage.clear()
  })

  describe("getGuestSessions", () => {
    it("returns empty array when no sessions exist", () => {
      expect(getGuestSessions()).toEqual([])
    })

    it("returns parsed sessions from localStorage", () => {
      const sessions = [{ id: "abc", type: "work" as const, durationMinutes: 25, startedAt: "...", completedAt: null, completed: false, taskId: null, tagId: null }]
      localStorage.setItem("poromodo_guest_sessions", JSON.stringify(sessions))
      expect(getGuestSessions()).toHaveLength(1)
    })

    it("returns empty array for corrupted data", () => {
      localStorage.setItem("poromodo_guest_sessions", "not-json{{{")
      expect(getGuestSessions()).toEqual([])
    })
  })

  describe("saveGuestSession", () => {
    it("creates a session with generated id and timestamp", () => {
      const entry = saveGuestSession({ type: "work", durationMinutes: 25 })
      expect(entry.id).toBeDefined()
      expect(entry.type).toBe("work")
      expect(entry.durationMinutes).toBe(25)
      expect(entry.completed).toBe(false)
      expect(entry.completedAt).toBeNull()
      expect(entry.startedAt).toBeDefined()
    })

    it("persists session to localStorage", () => {
      saveGuestSession({ type: "short_break", durationMinutes: 5 })
      saveGuestSession({ type: "work", durationMinutes: 25 })
      expect(getGuestSessions()).toHaveLength(2)
    })

    it("accepts optional taskId and tagId", () => {
      const entry = saveGuestSession({
        type: "work",
        durationMinutes: 25,
        taskId: "task_1",
        tagId: "tag_1",
      })
      expect(entry.taskId).toBe("task_1")
      expect(entry.tagId).toBe("tag_1")
    })

    it("defaults taskId and tagId to null", () => {
      const entry = saveGuestSession({ type: "work", durationMinutes: 25 })
      expect(entry.taskId).toBeNull()
      expect(entry.tagId).toBeNull()
    })
  })

  describe("completeGuestSession", () => {
    it("marks session as completed", () => {
      const entry = saveGuestSession({ type: "work", durationMinutes: 25 })
      completeGuestSession(entry.id)
      const sessions = getGuestSessions()
      expect(sessions[0].completed).toBe(true)
      expect(sessions[0].completedAt).toBeDefined()
    })

    it("does nothing for non-existent id", () => {
      saveGuestSession({ type: "work", durationMinutes: 25 })
      completeGuestSession("nonexistent")
      const sessions = getGuestSessions()
      expect(sessions[0].completed).toBe(false)
    })
  })

  describe("getGuestCompletedCount", () => {
    it("returns 0 when no completed sessions", () => {
      saveGuestSession({ type: "work", durationMinutes: 25 })
      expect(getGuestCompletedCount()).toBe(0)
    })

    it("counts only completed work sessions", () => {
      const s1 = saveGuestSession({ type: "work", durationMinutes: 25 })
      saveGuestSession({ type: "short_break", durationMinutes: 5 })
      completeGuestSession(s1.id)
      expect(getGuestCompletedCount()).toBe(1)
    })

    it("does not count break sessions", () => {
      const brk = saveGuestSession({ type: "short_break", durationMinutes: 5 })
      completeGuestSession(brk.id)
      expect(getGuestCompletedCount()).toBe(0)
    })
  })

  describe("clearGuestData", () => {
    it("removes all guest data from localStorage", () => {
      saveGuestSession({ type: "work", durationMinutes: 25 })
      dismissGuestCta()
      clearGuestData()
      expect(getGuestSessions()).toEqual([])
      expect(isGuestCtaDismissed()).toBe(false)
    })
  })

  describe("isGuestCtaDismissed / dismissGuestCta", () => {
    it("returns false by default", () => {
      expect(isGuestCtaDismissed()).toBe(false)
    })

    it("returns true after dismiss", () => {
      dismissGuestCta()
      expect(isGuestCtaDismissed()).toBe(true)
    })
  })
})
