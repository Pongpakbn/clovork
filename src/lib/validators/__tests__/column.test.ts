import { describe, it, expect } from "vitest"
import { createColumnSchema, updateColumnSchema } from "@/lib/validators/column"

describe("createColumnSchema", () => {
  it("validates a valid column", () => {
    const result = createColumnSchema.safeParse({
      id: "col_1",
      title: "To Do",
      position: 0,
    })
    expect(result.success).toBe(true)
  })

  it("accepts optional color", () => {
    const result = createColumnSchema.safeParse({
      id: "col_1",
      title: "To Do",
      position: 0,
      color: "#ff0000",
    })
    expect(result.success).toBe(true)
  })

  it("rejects empty title", () => {
    const result = createColumnSchema.safeParse({
      id: "col_1",
      title: "",
      position: 0,
    })
    expect(result.success).toBe(false)
  })

  it("rejects missing required fields", () => {
    const result = createColumnSchema.safeParse({ title: "A" })
    expect(result.success).toBe(false)
  })

  it("rejects title over 50 chars", () => {
    const result = createColumnSchema.safeParse({
      id: "col_1",
      title: "x".repeat(51),
      position: 0,
    })
    expect(result.success).toBe(false)
  })

  it("rejects invalid hex color", () => {
    const result = createColumnSchema.safeParse({
      id: "col_1",
      title: "Test",
      position: 0,
      color: "red",
    })
    expect(result.success).toBe(false)
  })

  it("rejects negative position", () => {
    const result = createColumnSchema.safeParse({
      id: "col_1",
      title: "Test",
      position: -1,
    })
    expect(result.success).toBe(false)
  })

  it("rejects id over 50 chars", () => {
    const result = createColumnSchema.safeParse({
      id: "x".repeat(51),
      title: "Test",
      position: 0,
    })
    expect(result.success).toBe(false)
  })
})

describe("updateColumnSchema", () => {
  it("requires id", () => {
    const result = updateColumnSchema.safeParse({ title: "New" })
    expect(result.success).toBe(false)
  })

  it("allows partial updates", () => {
    const result = updateColumnSchema.safeParse({
      id: "col_1",
      title: "Updated",
    })
    expect(result.success).toBe(true)
  })

  it("allows updating all fields", () => {
    const result = updateColumnSchema.safeParse({
      id: "col_1",
      title: "Updated",
      position: 5,
      color: "#00ff00",
    })
    expect(result.success).toBe(true)
  })

  it("rejects empty title when provided", () => {
    const result = updateColumnSchema.safeParse({
      id: "col_1",
      title: "",
    })
    expect(result.success).toBe(false)
  })

  it("rejects invalid hex color", () => {
    const result = updateColumnSchema.safeParse({
      id: "col_1",
      color: "#gggggg",
    })
    expect(result.success).toBe(false)
  })

  it("rejects title over 50 chars", () => {
    const result = updateColumnSchema.safeParse({
      id: "col_1",
      title: "x".repeat(51),
    })
    expect(result.success).toBe(false)
  })

  it("rejects negative position", () => {
    const result = updateColumnSchema.safeParse({
      id: "col_1",
      position: -1,
    })
    expect(result.success).toBe(false)
  })
})
