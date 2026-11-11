import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { renderHook } from "@testing-library/react"

vi.mock("@/lib/audio", () => ({
  getYouTubePlayerInfo: vi.fn(() => null),
  toggleYouTubePlayback: vi.fn(),
  seekYouTubeTo: vi.fn(),
}))
vi.mock("@/lib/audio/silent-anchor", () => ({
  startSilentAnchor: vi.fn(),
  stopSilentAnchor: vi.fn(),
}))

import { useYouTubeMediaSession } from "@/hooks/use-media-session"
import { getYouTubePlayerInfo, seekYouTubeTo, toggleYouTubePlayback, type YouTubePlayerInfo } from "@/lib/audio"
import { startSilentAnchor, stopSilentAnchor } from "@/lib/audio/silent-anchor"

type Handler = (details: { action: string; seekTime?: number }) => void

let handlers: Record<string, Handler | null>
let session: {
  metadata: { title: string; artwork: { src: string }[] } | null
  playbackState: string
  setActionHandler: (action: string, handler: Handler | null) => void
  setPositionState: ReturnType<typeof vi.fn>
}

const track = (over: Partial<YouTubePlayerInfo> = {}): YouTubePlayerInfo => ({
  playing: true,
  currentTime: 12.4,
  duration: 200,
  title: "Some Track",
  videoId: "abc123",
  isPlaylist: false,
  loadedRefKey: "v:abc123",
  ...over,
})

const press = (action: string, extra: object = {}) => handlers[action]?.({ action, ...extra })

describe("useYouTubeMediaSession", () => {
  beforeEach(() => {
    handlers = {}
    session = {
      metadata: null,
      playbackState: "none",
      setActionHandler: (action, handler) => {
        handlers[action] = handler
      },
      setPositionState: vi.fn(),
    }
    Object.defineProperty(navigator, "mediaSession", { configurable: true, value: session })
    vi.stubGlobal(
      "MediaMetadata",
      class {
        constructor(init: object) {
          Object.assign(this, init)
        }
      },
    )
    vi.mocked(getYouTubePlayerInfo).mockReturnValue(null)
  })

  afterEach(() => {
    vi.clearAllMocks()
    vi.unstubAllGlobals()
    Reflect.deleteProperty(navigator, "mediaSession")
  })

  it("stays out of the way while inactive", () => {
    renderHook(() => useYouTubeMediaSession({ active: false, info: null, onNext: vi.fn(), onPrevious: vi.fn() }))
    expect(handlers).toEqual({})
    expect(startSilentAnchor).not.toHaveBeenCalled()
  })

  it("does nothing where the Media Session API is missing", () => {
    Reflect.deleteProperty(navigator, "mediaSession")
    expect(() =>
      renderHook(() => useYouTubeMediaSession({ active: true, info: track(), onNext: vi.fn(), onPrevious: vi.fn() })),
    ).not.toThrow()
    expect(startSilentAnchor).not.toHaveBeenCalled()
  })

  it("publishes the track's title, cover, state and position", () => {
    renderHook(() => useYouTubeMediaSession({ active: true, info: track(), onNext: vi.fn(), onPrevious: vi.fn() }))
    expect(startSilentAnchor).toHaveBeenCalledTimes(1)
    expect(session.metadata?.title).toBe("Some Track")
    expect(session.metadata?.artwork[0].src).toContain("abc123")
    expect(session.playbackState).toBe("playing")
    expect(session.setPositionState).toHaveBeenLastCalledWith({ duration: 200, position: 12, playbackRate: 1 })
  })

  it("follows the snapshot as it changes", () => {
    const { rerender } = renderHook(
      ({ info }: { info: YouTubePlayerInfo | null }) =>
        useYouTubeMediaSession({ active: true, info, onNext: vi.fn(), onPrevious: vi.fn() }),
      { initialProps: { info: track() as YouTubePlayerInfo | null } },
    )
    rerender({ info: track({ playing: false, title: "Other", videoId: "zzz" }) })
    expect(session.playbackState).toBe("paused")
    expect(session.metadata?.title).toBe("Other")
    rerender({ info: null })
    expect(session.playbackState).toBe("none")
  })

  it("clears the position for a live stream with no duration", () => {
    renderHook(() =>
      useYouTubeMediaSession({ active: true, info: track({ duration: 0 }), onNext: vi.fn(), onPrevious: vi.fn() }),
    )
    expect(session.setPositionState).toHaveBeenLastCalledWith()
  })

  it("routes next and previous to the latest card handlers", () => {
    const first = vi.fn()
    const next = vi.fn()
    const previous = vi.fn()
    const { rerender } = renderHook(
      ({ onNext }: { onNext: () => void }) =>
        useYouTubeMediaSession({ active: true, info: track(), onNext, onPrevious: previous }),
      { initialProps: { onNext: first } },
    )
    rerender({ onNext: next })
    press("nexttrack")
    press("previoustrack")
    expect(first).not.toHaveBeenCalled()
    expect(next).toHaveBeenCalledTimes(1)
    expect(previous).toHaveBeenCalledTimes(1)
  })

  it("play and pause only toggle when the live state differs", () => {
    renderHook(() => useYouTubeMediaSession({ active: true, info: track(), onNext: vi.fn(), onPrevious: vi.fn() }))
    vi.mocked(getYouTubePlayerInfo).mockReturnValue(track({ playing: true }))
    press("play")
    expect(toggleYouTubePlayback).not.toHaveBeenCalled()
    press("pause")
    expect(toggleYouTubePlayback).toHaveBeenCalledTimes(1)
    vi.mocked(getYouTubePlayerInfo).mockReturnValue(track({ playing: false }))
    press("pause")
    expect(toggleYouTubePlayback).toHaveBeenCalledTimes(1)
    press("play")
    expect(toggleYouTubePlayback).toHaveBeenCalledTimes(2)
  })

  it("seeks to the requested time", () => {
    renderHook(() => useYouTubeMediaSession({ active: true, info: track(), onNext: vi.fn(), onPrevious: vi.fn() }))
    press("seekto", { seekTime: 42 })
    expect(seekYouTubeTo).toHaveBeenCalledWith(42)
  })

  it("releases the session when the sound goes away", () => {
    const { rerender } = renderHook(
      ({ active }: { active: boolean }) =>
        useYouTubeMediaSession({ active, info: track(), onNext: vi.fn(), onPrevious: vi.fn() }),
      { initialProps: { active: true } },
    )
    rerender({ active: false })
    expect(handlers.play).toBeNull()
    expect(handlers.nexttrack).toBeNull()
    expect(session.metadata).toBeNull()
    expect(session.playbackState).toBe("none")
    expect(stopSilentAnchor).toHaveBeenCalledTimes(1)
  })
})
