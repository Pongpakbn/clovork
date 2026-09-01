import { describe, it, expect } from "vitest"
import { cn, splitClock } from "@/lib/utils"

describe("cn", () => {
  it("merges class names", () => {
    expect(cn("foo", "bar")).toBe("foo bar")
  })

  it("handles conditional classes", () => {
    expect(cn("base", false && "hidden", "active")).toBe("base active")
  })

  it("merges tailwind classes correctly (dedupes)", () => {
    expect(cn("px-2", "px-4")).toBe("px-4")
  })

  it("handles undefined and null values", () => {
    expect(cn("base", undefined, null, "end")).toBe("base end")
  })

  it("handles empty input", () => {
    expect(cn()).toBe("")
  })
})

describe("splitClock", () => {
  it("splits and zero-pads minutes and seconds", () => {
    expect(splitClock(1500)).toEqual(["25", "00"])
    expect(splitClock(65)).toEqual(["01", "05"])
    expect(splitClock(9)).toEqual(["00", "09"])
  })

  it("handles zero", () => {
    expect(splitClock(0)).toEqual(["00", "00"])
  })
})
