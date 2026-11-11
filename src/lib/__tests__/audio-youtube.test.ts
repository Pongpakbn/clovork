import { describe, it, expect } from "vitest"
import {
  playYouTubeUrl,
  nextYouTubeTrack,
  previousYouTubeTrack,
  startYouTubeRadio,
  youTubeLoadedRefKey,
  getYouTubePlayerInfo,
  setYouTubeQueue,
  setYouTubeUrl,
} from "@/lib/audio"

// No player has been created in this module instance, so these cover the
// guard paths that must never throw before the IFrame API is ready.
describe("YouTube controls without a ready player", () => {
  it("navigation reports failure instead of throwing", () => {
    expect(nextYouTubeTrack()).toBe(false)
    expect(previousYouTubeTrack()).toBe(false)
    expect(startYouTubeRadio()).toBe(false)
  })

  it("exposes no player info or loaded ref yet", () => {
    expect(getYouTubePlayerInfo()).toBeNull()
    expect(youTubeLoadedRefKey()).toBeNull()
  })

  it("rejects non-YouTube links", () => {
    expect(playYouTubeUrl("https://example.com/video")).toBe(false)
    expect(playYouTubeUrl("not a url")).toBe(false)
  })

  it("accepts mirrored link/queue state without side effects", () => {
    expect(() => {
      setYouTubeUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ")
      setYouTubeQueue(["https://www.youtube.com/watch?v=dQw4w9WgXcQ"])
    }).not.toThrow()
  })
})
