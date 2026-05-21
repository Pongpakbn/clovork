import { describe, it, expect } from "vitest"
import { createTaskSchema, updateTaskSchema, moveTaskSchema } from "@/lib/validators/task"

describe("createTaskSchema", () => {
  it("validates a minimal valid task", () => {
    const result = createTaskSchema.safeParse({
      title: "My Task",
      columnId: "col_1",
      position: 1,
    })
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.pomodorosEstimate).toBe(1) // default
      expect(result.data.recurrence).toBe("none") // default
    }
  })

  it("trims whitespace from title", () => {
    const result = createTaskSchema.safeParse({
      title: "  My Task  ",
      columnId: "col_1",
      position: 1,
    })
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.title).toBe("My Task")
    }
  })

  it("rejects empty title", () => {
    const result = createTaskSchema.safeParse({
      title: "",
      columnId: "col_1",
      position: 1,
    })
    expect(result.success).toBe(false)
  })

  it("rejects title longer than 200 chars", () => {
    const result = createTaskSchema.safeParse({
      title: "x".repeat(201),
      columnId: "col_1",
      position: 1,
    })
    expect(result.success).toBe(false)
  })

  it("accepts all optional fields", () => {
    const result = createTaskSchema.safeParse({
      title: "Full Task",
      description: "A description",
      columnId: "col_1",
      position: 2.5,
      pomodorosEstimate: 4,
      dueDate: "2025-12-31",
      recurrence: "daily",
    })
    expect(result.success).toBe(true)
  })

  it("rejects invalid recurrence value", () => {
    const result = createTaskSchema.safeParse({
      title: "Task",
      columnId: "col_1",
      position: 1,
      recurrence: "monthly",
    })
    expect(result.success).toBe(false)
  })

  it("rejects pomodorosEstimate < 1", () => {
    const result = createTaskSchema.safeParse({
      title: "Task",
      columnId: "col_1",
      position: 1,
      pomodorosEstimate: 0,
    })
    expect(result.success).toBe(false)
  })

  it("accepts nullable dueDate", () => {
    const result = createTaskSchema.safeParse({
      title: "Task",
      columnId: "col_1",
      position: 1,
      dueDate: null,
    })
    expect(result.success).toBe(true)
  })
})

describe("updateTaskSchema", () => {
  it("requires id", () => {
    const result = updateTaskSchema.safeParse({ title: "Updated" })
    expect(result.success).toBe(false)
  })

  it("allows partial updates with id", () => {
    const result = updateTaskSchema.safeParse({ id: "task_1", title: "New Title" })
    expect(result.success).toBe(true)
  })

  it("allows nullable description", () => {
    expect(updateTaskSchema.safeParse({ id: "task_1", description: null }).success).toBe(true)
    expect(updateTaskSchema.safeParse({ id: "task_1", description: "New desc" }).success).toBe(true)
  })

  it("rejects pomodorosCompleted < 0", () => {
    const result = updateTaskSchema.safeParse({ id: "task_1", pomodorosCompleted: -1 })
    expect(result.success).toBe(false)
  })
})

describe("moveTaskSchema", () => {
  it("validates a valid move", () => {
    const result = moveTaskSchema.safeParse({
      id: "task_1",
      columnId: "col_2",
      position: 3,
    })
    expect(result.success).toBe(true)
  })

  it("rejects missing fields", () => {
    expect(moveTaskSchema.safeParse({ id: "task_1" }).success).toBe(false)
    expect(moveTaskSchema.safeParse({}).success).toBe(false)
  })
})
