import { describe, it, expect, beforeEach, vi } from "vitest"
import { formatLyricOffset, getLyricOffsets, setLyricOffset, subscribeLyricOffsets } from "@/lib/lyric-offset"
import { KEYS } from "@/lib/store/storage"

describe("lyric offsets", () => {
  beforeEach(() => localStorage.clear())

  it("stores per video, clamps, rounds and removes zero", () => {
    setLyricOffset("a", -0.5)
    setLyricOffset("b", 99)
    setLyricOffset("c", 0.333)
    expect(getLyricOffsets()).toEqual({ a: -0.5, b: 10, c: 0.33 })
    setLyricOffset("a", 0)
    expect(getLyricOffsets()).toEqual({ b: 10, c: 0.33 })
  })

  it("returns a stable object until the value changes", () => {
    setLyricOffset("a", 1)
    expect(getLyricOffsets()).toBe(getLyricOffsets())
  })

  it("ignores a corrupt stored value", () => {
    localStorage.setItem(KEYS.lyricOffsets, "{not json")
    expect(getLyricOffsets()).toEqual({})
    localStorage.setItem(KEYS.lyricOffsets, JSON.stringify({ a: "x" }))
    expect(getLyricOffsets()).toEqual({})
  })

  it("notifies subscribers", () => {
    const fn = vi.fn()
    const off = subscribeLyricOffsets(fn)
    setLyricOffset("a", 0.25)
    off()
    setLyricOffset("a", 0.5)
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it("formats with a sign", () => {
    expect(formatLyricOffset(0)).toBe("0s")
    expect(formatLyricOffset(1.25)).toBe("+1.25s")
    expect(formatLyricOffset(-0.5)).toBe("−0.50s")
  })
})
