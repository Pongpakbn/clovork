import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"

const toastError = vi.fn()
vi.mock("sonner", () => ({ toast: { error: (...a: unknown[]) => toastError(...a), success: vi.fn() } }))

const A = "https://www.youtube.com/watch?v=aaaaaaaaaaa"
const B = "https://www.youtube.com/watch?v=bbbbbbbbbbb"
const PLAYLIST = "https://www.youtube.com/playlist?list=PLtestplaylist"

interface Events {
  onReady?: (e: { target: FakePlayer }) => void
  onStateChange?: (e: { data: number; target: FakePlayer }) => void
  onError?: (e: { data: number }) => void
}

class FakePlayer {
  state = -1
  videoId = "aaaaaaaaaaa"
  playVideo = vi.fn(() => { this.state = 1 })
  pauseVideo = vi.fn(() => { this.state = 2 })
  setVolume = vi.fn()
  loadVideoById = vi.fn((id: string) => { this.videoId = id; this.state = 1 })
  loadPlaylist = vi.fn()
  nextVideo = vi.fn()
  previousVideo = vi.fn()
  seekTo = vi.fn()
  getPlayerState = () => this.state
  getCurrentTime = () => 12
  getDuration = () => 200
  getVideoData = () => ({ title: "Song", video_id: this.videoId })
}

type Audio = typeof import("@/lib/audio")

let player: FakePlayer
let events: Events

// Fresh module state per test (audio.ts keeps its player in module scope),
// with a fake IFrame API and a "cross-origin" iframe so onLoad proceeds.
async function boot(opts: { url?: string; queue?: string[] } = {}) {
  vi.resetModules()
  document.body.innerHTML = ""
  player = new FakePlayer()
  events = {}
  ;(window as unknown as { YT: unknown }).YT = {
    Player: function (_el: unknown, options: { events: Events }) {
      events = options.events
      return player
    },
  }
  const audio: Audio = await import("@/lib/audio")
  audio.setYouTubeUrl(opts.url ?? A)
  audio.setYouTubeQueue(opts.queue ?? [])
  return audio
}

// Start playback and walk it through iframe load → onReady.
async function startReady(audio: Audio) {
  audio.playSound("youtube", 0.5)
  await vi.waitFor(() => expect(document.querySelector("iframe")).not.toBeNull())
  document.querySelector("iframe")!.dispatchEvent(new Event("load"))
  events.onReady!({ target: player })
}

// jsdom's own accessor — restored after each test. Deleting the override
// instead would strip contentWindow from every iframe for good, and jsdom's
// window.close() then throws at teardown ("reading 'close'" of undefined),
// failing the whole run with an unhandled error.
const originalContentWindow = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, "contentWindow")

beforeEach(() => {
  toastError.mockClear()
  // Make iframe.contentWindow.document throw like a loaded cross-origin embed
  Object.defineProperty(HTMLIFrameElement.prototype, "contentWindow", {
    configurable: true,
    get() { return { get document(): never { throw new DOMException("cross-origin") } } },
  })
})
afterEach(() => {
  vi.useRealTimers()
  // Drop the player's hidden iframe before the real accessor comes back
  document.body.innerHTML = ""
  if (originalContentWindow) {
    Object.defineProperty(HTMLIFrameElement.prototype, "contentWindow", originalContentWindow)
  }
})

describe("YouTube player lifecycle", () => {
  it("builds one hidden embed for the saved link and plays once ready", async () => {
    const audio = await boot()
    await startReady(audio)
    expect(document.querySelectorAll("iframe")).toHaveLength(1)
    expect(document.querySelector("iframe")!.src).toContain("youtube-nocookie.com/embed/aaaaaaaaaaa")
    expect(player.setVolume).toHaveBeenCalledWith(50)
    expect(player.playVideo).toHaveBeenCalled()
    expect(audio.youTubeLoadedRefKey()).toBe("v:aaaaaaaaaaa")
  })

  it("stays paused after onReady if the sound was switched off while loading", async () => {
    const audio = await boot()
    audio.playSound("youtube", 0.5)
    await vi.waitFor(() => expect(document.querySelector("iframe")).not.toBeNull())
    audio.stopSound("youtube")
    document.querySelector("iframe")!.dispatchEvent(new Event("load"))
    events.onReady!({ target: player })
    expect(player.pauseVideo).toHaveBeenCalled()
    expect(player.playVideo).not.toHaveBeenCalled()
  })

  it("reports live player info", async () => {
    const audio = await boot()
    await startReady(audio)
    expect(audio.getYouTubePlayerInfo()).toMatchObject({
      playing: true, title: "Song", videoId: "aaaaaaaaaaa", isPlaylist: false, duration: 200,
    })
  })
})

describe("card navigation", () => {
  it("playYouTubeUrl loads a different track and keeps it across setting changes", async () => {
    const audio = await boot()
    await startReady(audio)
    expect(audio.playYouTubeUrl(B)).toBe(true)
    expect(player.loadVideoById).toHaveBeenCalledWith("bbbbbbbbbbb")
    // A volume drag re-runs playSound — it must not yank back to the saved link
    audio.playSound("youtube", 0.8)
    expect(player.loadVideoById).toHaveBeenCalledTimes(1)
    expect(audio.youTubeLoadedRefKey()).toBe("v:bbbbbbbbbbb")
  })

  it("replaying an ended track seeks to the start instead of stalling", async () => {
    const audio = await boot()
    await startReady(audio)
    player.state = 0
    audio.playYouTubeUrl(A)
    expect(player.seekTo).toHaveBeenCalledWith(0, true)
  })

  it("next/previous drive the player's playlist walk", async () => {
    const audio = await boot({ url: PLAYLIST })
    await startReady(audio)
    expect(audio.getYouTubePlayerInfo()!.isPlaylist).toBe(true)
    expect(audio.nextYouTubeTrack()).toBe(true)
    expect(player.nextVideo).toHaveBeenCalledTimes(1)
    expect(audio.previousYouTubeTrack()).toBe(true)
    expect(player.previousVideo).toHaveBeenCalledTimes(1)
  })

  it("card pause survives an unrelated settings change; re-toggle clears it", async () => {
    const audio = await boot()
    await startReady(audio)
    audio.toggleYouTubePlayback() // playing → user pause
    expect(player.pauseVideo).toHaveBeenCalled()
    player.playVideo.mockClear()
    audio.playSound("youtube", 0.9)
    expect(player.playVideo).not.toHaveBeenCalled()
    audio.stopSound("youtube")
    audio.playSound("youtube", 0.9)
    expect(player.playVideo).toHaveBeenCalled()
  })
})

describe("auto-advance when a track ends", () => {
  it("walks the queue for a lone video after the grace period", async () => {
    vi.useFakeTimers()
    const audio = await boot({ url: A, queue: [B] })
    audio.playSound("youtube", 0.5)
    await vi.advanceTimersByTimeAsync(0)
    document.querySelector("iframe")!.dispatchEvent(new Event("load"))
    events.onReady!({ target: player })

    player.state = 0
    events.onStateChange!({ data: 0, target: player })
    expect(player.loadVideoById).not.toHaveBeenCalled() // waits out the grace period
    vi.advanceTimersByTime(2000)
    expect(player.loadVideoById).toHaveBeenCalledWith("bbbbbbbbbbb")
  })

  it("does nothing if the player left ENDED during the grace period", async () => {
    vi.useFakeTimers()
    const audio = await boot({ url: A, queue: [B] })
    audio.playSound("youtube", 0.5)
    await vi.advanceTimersByTimeAsync(0)
    document.querySelector("iframe")!.dispatchEvent(new Event("load"))
    events.onReady!({ target: player })

    player.state = 0
    events.onStateChange!({ data: 0, target: player })
    player.state = 1 // YouTube moved on by itself
    vi.advanceTimersByTime(2000)
    expect(player.loadVideoById).not.toHaveBeenCalled()
    expect(player.nextVideo).not.toHaveBeenCalled()
  })

  it("steps a finished saved playlist forward with nextVideo", async () => {
    vi.useFakeTimers()
    const audio = await boot({ url: PLAYLIST })
    audio.playSound("youtube", 0.5)
    await vi.advanceTimersByTimeAsync(0)
    document.querySelector("iframe")!.dispatchEvent(new Event("load"))
    events.onReady!({ target: player })

    player.state = 0
    events.onStateChange!({ data: 0, target: player })
    vi.advanceTimersByTime(2000)
    expect(player.nextVideo).toHaveBeenCalledTimes(1)
  })

  it("hands a lone video with no queue to the radio mix, starting past the seed", async () => {
    vi.useFakeTimers()
    const audio = await boot({ url: A })
    audio.playSound("youtube", 0.5)
    await vi.advanceTimersByTimeAsync(0)
    document.querySelector("iframe")!.dispatchEvent(new Event("load"))
    events.onReady!({ target: player })

    player.state = 0
    events.onStateChange!({ data: 0, target: player })
    vi.advanceTimersByTime(2000)
    expect(player.loadPlaylist).toHaveBeenCalledWith(
      expect.objectContaining({ list: "RDaaaaaaaaaaa", listType: "playlist", index: 1 }),
    )
  })

  it("stopping the sound cancels a pending advance", async () => {
    vi.useFakeTimers()
    const audio = await boot({ url: A, queue: [B] })
    audio.playSound("youtube", 0.5)
    await vi.advanceTimersByTimeAsync(0)
    document.querySelector("iframe")!.dispatchEvent(new Event("load"))
    events.onReady!({ target: player })

    player.state = 0
    events.onStateChange!({ data: 0, target: player })
    audio.stopSound("youtube")
    vi.advanceTimersByTime(5000)
    expect(player.loadVideoById).not.toHaveBeenCalled()
  })
})

describe("errors", () => {
  it("a dead queue entry advances to the next link instead of snapping back", async () => {
    const audio = await boot({ url: A, queue: [B] })
    await startReady(audio)
    audio.playYouTubeUrl(B)
    player.loadVideoById.mockClear()
    events.onError!({ data: 150 })
    expect(toastError).toHaveBeenCalled()
    expect(player.loadVideoById).toHaveBeenCalledWith("aaaaaaaaaaa")
  })

  it("skips a dead track inside a saved playlist, then gives up after a streak", async () => {
    const audio = await boot({ url: PLAYLIST })
    await startReady(audio)
    for (let i = 0; i < 3; i++) events.onError!({ data: 101 })
    expect(player.nextVideo).toHaveBeenCalledTimes(3)
    events.onError!({ data: 101 }) // 4th in a row: the mix itself is unplayable
    expect(player.nextVideo).toHaveBeenCalledTimes(3)
    expect(toastError).toHaveBeenCalledWith("YouTube sound unavailable", {
      description: "The owner disabled embedding for this video.",
    })
  })

  it("rate-limits repeated error toasts", async () => {
    const audio = await boot()
    await startReady(audio)
    events.onError!({ data: 100 })
    events.onError!({ data: 100 })
    expect(toastError).toHaveBeenCalledTimes(1)
  })
})
