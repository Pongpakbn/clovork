import { describe, it, expect } from "vitest"
import { startSessionSchema, completeSessionSchema } from "@/lib/validators/session"

describe("startSessionSchema", () => {
  it("validates a valid work session", () => {
    const result = startSessionSchema.safeParse({
      type: "work",
      durationMinutes: 25,
    })
    expect(result.success).toBe(true)
  })

  it("accepts all session types", () => {
    for (const type of ["work", "short_break", "long_break"] as const) {
      const result = startSessionSchema.safeParse({
        type,
        durationMinutes: 5,
      })
      expect(result.success).toBe(true)
    }
  })

  it("accepts optional taskId and tagId", () => {
    const result = startSessionSchema.safeParse({
      type: "work",
      durationMinutes: 25,
      taskId: "task_1",
      tagId: "tag_1",
    })
    expect(result.success).toBe(true)
  })

  it("rejects invalid session type", () => {
    const result = startSessionSchema.safeParse({
      type: "nap",
      durationMinutes: 30,
    })
    expect(result.success).toBe(false)
  })

  it("rejects duration less than 1 minute", () => {
    const result = startSessionSchema.safeParse({
      type: "work",
      durationMinutes: 0,
    })
    expect(result.success).toBe(false)
  })

  it("rejects missing required fields", () => {
    const result = startSessionSchema.safeParse({})
    expect(result.success).toBe(false)
  })
})

describe("completeSessionSchema", () => {
  it("validates with a valid id", () => {
    const result = completeSessionSchema.safeParse({ id: "sess_123" })
    expect(result.success).toBe(true)
  })

  it("rejects missing id", () => {
    const result = completeSessionSchema.safeParse({})
    expect(result.success).toBe(false)
  })
})
