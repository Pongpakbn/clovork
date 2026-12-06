import { describe, it, expect } from "vitest"
import { activeLyricIndex, lyricsQueryFromTitle, parseLrc } from "@/lib/lyrics"

describe("lyricsQueryFromTitle", () => {
  it("drops uploader noise and separators", () => {
    expect(lyricsQueryFromTitle("Artist - Song (Official Video)")).toBe("Artist Song")
    expect(lyricsQueryFromTitle("Artist - Song [Lyrics] | HD")).toBe("Artist Song HD")
    expect(lyricsQueryFromTitle("Plain Title")).toBe("Plain Title")
  })
})

describe("parseLrc / activeLyricIndex", () => {
  const lines = parseLrc("[00:01.50] one\n[00:05.00] two\nnot a lyric line\n[01:00.00] three")
  it("parses timestamps and skips other rows", () => {
    expect(lines).toEqual([
      { t: 1.5, text: "one" },
      { t: 5, text: "two" },
      { t: 60, text: "three" },
    ])
  })
  it("finds the line being sung", () => {
    expect(activeLyricIndex(lines, 0)).toBe(-1)
    expect(activeLyricIndex(lines, 1.5)).toBe(0)
    expect(activeLyricIndex(lines, 30)).toBe(1)
    expect(activeLyricIndex(lines, 999)).toBe(2)
  })
  it("returns no lines for unsynced text", () => {
    expect(parseLrc("just words\nmore words")).toEqual([])
  })
})
