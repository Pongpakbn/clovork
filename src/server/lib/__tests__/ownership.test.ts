import { describe, it, expect } from "vitest"
import { assertFound } from "@/server/lib/ownership"
import { TRPCError } from "@trpc/server"

describe("assertFound", () => {
  it("returns first element when array is non-empty", () => {
    const result = assertFound([{ id: "1", name: "test" }], "Resource")
    expect(result).toEqual({ id: "1", name: "test" })
  })

  it("throws NOT_FOUND when array is empty", () => {
    expect(() => assertFound([], "Task")).toThrow(TRPCError)
    expect(() => assertFound([], "Task")).toThrow("Task not found")
  })

  it("includes label in error message", () => {
    expect(() => assertFound([], "Column")).toThrow("Column not found")
    expect(() => assertFound([], "Settings")).toThrow("Settings not found")
  })
})
