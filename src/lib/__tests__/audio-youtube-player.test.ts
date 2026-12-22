import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"

const toastError = vi.fn()
vi.mock("sonner", () => ({ toast: { error: (...a: unknown[]) => toastError(...a), success: vi.fn() } }))

const A = "https://www.youtube.com/watch?v=aaaaaaaaaaa"
const B = "https://www.youtube.com/watch?v=bbbbbbbbbbb"
const PLAYLIST = "https://www.youtube.com/playlist?list=PLtestplaylist"
// A song picked from inside a playlist: watch?v=…&list=…
const PLAYLIST_FROM_C = "https://www.youtube.com/watch?v=ccccccccccc&list=PLtestplaylist"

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
  playVideoAt = vi.fn((i: number) => { this.playlistIndex = i; this.videoId = this.playlist?.[i] ?? this.videoId; this.state = 1 })
  playlist: string[] | null = null
  playlistIndex = -1
  getPlaylist = () => this.playlist
  getPlaylistIndex = () => this.playlistIndex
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
async function boot(opts: { url?: string } = {}) {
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

  it("re-toggling after a radio mix starts the saved link again, not the mix", async () => {
    const audio = await boot({ url: A })
    await startReady(audio)
    // The radio is seeded from the saved video itself (loaded ref v:aaaaaaaaaaa)
    expect(audio.startYouTubeRadio()).toBe(true)
    player.videoId = "radiotrack1"
    player.loadVideoById.mockClear()
    audio.stopSound("youtube")
    audio.playSound("youtube", 0.9)
    expect(player.loadVideoById).toHaveBeenCalledWith("aaaaaaaaaaa")
    expect(audio.getYouTubePlayerInfo()!.isPlaylist).toBe(false)
  })
})

describe("auto-advance when a track ends", () => {
  it("does nothing if the player left ENDED during the grace period", async () => {
    vi.useFakeTimers()
    const audio = await boot({ url: A })
    audio.playSound("youtube", 0.5)
    await vi.advanceTimersByTimeAsync(0)
    document.querySelector("iframe")!.dispatchEvent(new Event("load"))
    events.onReady!({ target: player })

    player.state = 0
    events.onStateChange!({ data: 0, target: player })
    player.state = 1 // YouTube moved on by itself
    vi.advanceTimersByTime(2000)
    expect(player.loadPlaylist).not.toHaveBeenCalled()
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

  it("hands a lone video to the radio mix after the grace period, starting past the seed", async () => {
    vi.useFakeTimers()
    const audio = await boot({ url: A })
    audio.playSound("youtube", 0.5)
    await vi.advanceTimersByTimeAsync(0)
    document.querySelector("iframe")!.dispatchEvent(new Event("load"))
    events.onReady!({ target: player })

    player.state = 0
    events.onStateChange!({ data: 0, target: player })
    expect(player.loadPlaylist).not.toHaveBeenCalled() // waits out the grace period
    vi.advanceTimersByTime(2000)
    expect(player.loadPlaylist).toHaveBeenCalledWith(
      expect.objectContaining({ list: "RDaaaaaaaaaaa", listType: "playlist", index: 1 }),
    )
  })

  it("stopping the sound cancels a pending advance", async () => {
    vi.useFakeTimers()
    const audio = await boot({ url: A })
    audio.playSound("youtube", 0.5)
    await vi.advanceTimersByTimeAsync(0)
    document.querySelector("iframe")!.dispatchEvent(new Event("load"))
    events.onReady!({ target: player })

    player.state = 0
    events.onStateChange!({ data: 0, target: player })
    audio.stopSound("youtube")
    vi.advanceTimersByTime(5000)
    expect(player.loadPlaylist).not.toHaveBeenCalled()
  })
})

describe("errors", () => {
  it("a dead search pick continues in its own radio, never back to the saved song", async () => {
    const audio = await boot({ url: A })
    await startReady(audio)
    audio.playYouTubeUrl(B)
    player.loadVideoById.mockClear()
    events.onError!({ data: 150 })
    expect(toastError).toHaveBeenCalled()
    expect(player.loadVideoById).not.toHaveBeenCalled()
    expect(player.loadPlaylist).toHaveBeenCalledWith({ list: "RDbbbbbbbbbbb", listType: "playlist", index: 1 })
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

  it("a radio that can't play parks on its seed instead of reloading the saved link", async () => {
    const audio = await boot({ url: A })
    await startReady(audio)
    audio.playYouTubeUrl(B)
    player.videoId = "bbbbbbbbbbb"
    expect(audio.startYouTubeRadio()).toBe(true)
    player.loadVideoById.mockClear()
    for (let i = 0; i < 4; i++) events.onError!({ data: 101 })
    expect(player.loadVideoById).not.toHaveBeenCalled()
    // a later unrelated settings pass must not yank it back to A either
    audio.playSound("youtube", 0.5)
    expect(player.loadVideoById).not.toHaveBeenCalled()
  })

  it("tells the user when a clip has no radio mix, and stays on it", async () => {
    vi.useFakeTimers()
    const audio = await boot({ url: A })
    audio.playSound("youtube", 0.5)
    await vi.advanceTimersByTimeAsync(0)
    document.querySelector("iframe")!.dispatchEvent(new Event("load"))
    events.onReady!({ target: player })
    audio.playYouTubeUrl(B)
    player.videoId = "bbbbbbbbbbb"
    player.loadVideoById.mockClear()
    expect(audio.startYouTubeRadio()).toBe(true)
    player.playlist = null // the mix never loaded
    await vi.advanceTimersByTimeAsync(10_000)
    expect(toastError).not.toHaveBeenCalled() // still patient
    await vi.advanceTimersByTimeAsync(6_000)
    expect(toastError).toHaveBeenCalledWith("No recommended videos", expect.anything())
    // never bounces to the first clip, now or on a later settings pass
    audio.playSound("youtube", 0.5)
    expect(player.loadVideoById).not.toHaveBeenCalled()
    // remembered: the next press answers at once
    expect(audio.startYouTubeRadio()).toBe(false)
  })

  it("a slow mix that loads within the grace period is not reported", async () => {
    vi.useFakeTimers()
    const audio = await boot({ url: A })
    audio.playSound("youtube", 0.5)
    await vi.advanceTimersByTimeAsync(0)
    document.querySelector("iframe")!.dispatchEvent(new Event("load"))
    events.onReady!({ target: player })
    audio.startYouTubeRadio()
    player.playlist = null
    await vi.advanceTimersByTimeAsync(8_000)
    player.playlist = ["x", "y", "z"]
    await vi.advanceTimersByTimeAsync(10_000)
    expect(toastError).not.toHaveBeenCalled()
  })

  it("rate-limits repeated error toasts", async () => {
    const audio = await boot()
    await startReady(audio)
    events.onError!({ data: 100 })
    events.onError!({ data: 100 })
    expect(toastError).toHaveBeenCalledTimes(1)
  })
})

describe("stuck embed recovery", () => {
  it("rebuilds the iframe after a player that never reached onReady times out", async () => {
    vi.useFakeTimers()
    const audio = await boot()
    audio.playSound("youtube", 0.5)
    await vi.advanceTimersByTimeAsync(0)
    expect(document.querySelectorAll("iframe")).toHaveLength(1)
    const first = document.querySelector("iframe")!
    // An error page fires `load` too, but onReady never comes
    first.dispatchEvent(new Event("load"))
    await vi.advanceTimersByTimeAsync(15_000)
    expect(toastError).toHaveBeenCalledTimes(1)
    expect(document.querySelector("iframe")).toBeNull()

    audio.playSound("youtube", 0.5)
    await vi.advanceTimersByTimeAsync(0)
    const second = document.querySelector("iframe")
    expect(second).not.toBeNull()
    expect(second).not.toBe(first)
  })
})

describe("suspend (mute)", () => {
  it("keeps the search pick and card pause across mute → unmute", async () => {
    const audio = await boot()
    await startReady(audio)
    audio.playYouTubeUrl(B)
    player.loadVideoById.mockClear()
    audio.suspendYouTube()
    expect(player.pauseVideo).toHaveBeenCalled()
    audio.playSound("youtube", 0.5)
    expect(player.loadVideoById).not.toHaveBeenCalled()
    expect(audio.youTubeLoadedRefKey()).toBe("v:bbbbbbbbbbb")

    audio.toggleYouTubePlayback() // user pauses from the card
    audio.suspendYouTube()
    player.playVideo.mockClear()
    audio.playSound("youtube", 0.5)
    expect(player.playVideo).not.toHaveBeenCalled()
  })
})

describe("picks made while muted", () => {
  it("a song picked while muted loads on unmute and survives later settings passes", async () => {
    const audio = await boot({ url: A })
    await startReady(audio)
    audio.suspendYouTube()
    audio.cueYouTubeUrl(B)
    expect(player.loadVideoById).not.toHaveBeenCalled() // still muted
    audio.playSound("youtube", 0.5)
    expect(player.loadVideoById).toHaveBeenCalledWith("bbbbbbbbbbb")
    audio.playSound("youtube", 0.8)
    expect(player.loadVideoById).toHaveBeenCalledTimes(1)
  })

  it("a link saved while muted replaces an earlier search pick on unmute", async () => {
    const C = "https://www.youtube.com/watch?v=ccccccccccc"
    const audio = await boot({ url: A })
    await startReady(audio)
    audio.playYouTubeUrl(B)
    audio.suspendYouTube()
    audio.setYouTubeUrl(C)
    audio.cueYouTubeUrl(C)
    audio.playSound("youtube", 0.5)
    expect(player.loadVideoById).toHaveBeenLastCalledWith("ccccccccccc")
  })

  it("picking the ended song again while muted starts it over on unmute", async () => {
    const audio = await boot({ url: A })
    await startReady(audio)
    audio.suspendYouTube()
    player.state = 0
    audio.cueYouTubeUrl(A)
    audio.playSound("youtube", 0.5)
    expect(player.loadVideoById).toHaveBeenCalledWith("aaaaaaaaaaa")
  })

  it("builds the player on the pick when nothing was loaded yet", async () => {
    const audio = await boot({ url: A })
    audio.cueYouTubeUrl(B)
    audio.playSound("youtube", 0.5)
    await vi.waitFor(() => expect(document.querySelector("iframe")).not.toBeNull())
    expect(document.querySelector("iframe")!.src).toContain("/embed/bbbbbbbbbbb")
  })
})

describe("picking the song a radio mix was seeded from", () => {
  it("plays that song instead of carrying on with the mix", async () => {
    const audio = await boot({ url: A })
    await startReady(audio)
    audio.startYouTubeRadio() // seeded from A
    player.videoId = "radiotrack1"
    audio.playYouTubeUrl(A)
    expect(player.loadVideoById).toHaveBeenCalledWith("aaaaaaaaaaa")
  })
})

describe("a clip with no radio mix", () => {
  it("is not reloaded by a later settings pass", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const audio = await boot({ url: A })
      await startReady(audio)
      audio.startYouTubeRadio()
      await vi.advanceTimersByTimeAsync(16_000) // no playlist ever arrives: A is remembered as having no mix
      audio.playYouTubeUrl(B)
      audio.startYouTubeRadio()
      for (let i = 0; i < 4; i++) events.onError!({ data: 150 }) // B's mix is given up on…
      player.videoId = "aaaaaaaaaaa" // …while the player sits on A
      expect(audio.startYouTubeRadio()).toBe(false)
      player.loadVideoById.mockClear()
      audio.playSound("youtube", 0.8)
      expect(player.loadVideoById).not.toHaveBeenCalled()
    } finally {
      vi.useRealTimers()
    }
  })
})

describe("volume", () => {
  it("a live volume change carries over to the next track", async () => {
    const audio = await boot({ url: A })
    await startReady(audio)
    audio.setVolume("youtube", 0.2)
    expect(player.setVolume).toHaveBeenLastCalledWith(20)
    audio.playYouTubeUrl(B)
    expect(player.setVolume).toHaveBeenLastCalledWith(20)
  })
})

describe("playlist edges", () => {
  async function readyPlaylist() {
    const audio = await boot({ url: PLAYLIST })
    await startReady(audio)
    player.playlist = ["x", "y", "z"]
    return audio
  }

  it("Next on the last entry starts the playlist over", async () => {
    const audio = await readyPlaylist()
    player.playlistIndex = 2
    audio.nextYouTubeTrack()
    expect(player.nextVideo).not.toHaveBeenCalled()
    expect(player.loadPlaylist).toHaveBeenCalledWith({ list: "PLtestplaylist", listType: "playlist" })
  })

  it("Next mid-playlist still walks the playlist", async () => {
    const audio = await readyPlaylist()
    player.playlistIndex = 1
    audio.nextYouTubeTrack()
    expect(player.nextVideo).toHaveBeenCalled()
  })

  it("a finished last entry starts the playlist over", async () => {
    vi.useFakeTimers()
    const audio = await boot({ url: PLAYLIST })
    audio.playSound("youtube", 0.5)
    await vi.advanceTimersByTimeAsync(0)
    document.querySelector("iframe")!.dispatchEvent(new Event("load"))
    events.onReady!({ target: player })
    player.playlist = ["x", "y"]
    player.playlistIndex = 1
    player.state = 0
    events.onStateChange!({ data: 0, target: player })
    await vi.advanceTimersByTimeAsync(2000)
    expect(player.loadPlaylist).toHaveBeenCalledWith({ list: "PLtestplaylist", listType: "playlist" })
  })

  it("Previous on the first entry stays inside the playlist", async () => {
    const audio = await readyPlaylist()
    player.playlistIndex = 0
    audio.previousYouTubeTrack()
    expect(player.loadVideoById).not.toHaveBeenCalled()
  })
})

describe("player host", () => {
  it("mounts a visible, titled iframe inside #yt-player-host when present", async () => {
    const audio = await boot()
    const host = document.createElement("div")
    host.id = "yt-player-host"
    document.body.appendChild(host)
    audio.playSound("youtube", 0.5)
    await vi.waitFor(() => expect(host.querySelector("iframe")).not.toBeNull())
    const iframe = host.querySelector("iframe")!
    expect(iframe.title).toBe("YouTube player")
    expect(iframe.getAttribute("aria-hidden")).toBeNull()
    expect(iframe.style.pointerEvents).toBe("")
  })
})

describe("YouTube playlist link that names a video", () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  async function ready(audio: Audio) {
    audio.playSound("youtube", 0.5)
    await vi.advanceTimersByTimeAsync(0)
    document.querySelector("iframe")!.dispatchEvent(new Event("load"))
    events.onReady!({ target: player })
  }

  it("embeds the chosen video with the playlist, so the first load starts on it", async () => {
    vi.useFakeTimers()
    const audio = await boot({ url: PLAYLIST_FROM_C })
    audio.playSound("youtube", 0.5)
    await vi.advanceTimersByTimeAsync(0)
    const src = document.querySelector("iframe")!.getAttribute("src")!
    expect(src).toContain("/embed/ccccccccccc?list=PLtestplaylist")
    expect(src).not.toContain("videoseries")
  })

  it("switching to it loads the playlist and jumps to the chosen video", async () => {
    vi.useFakeTimers()
    const audio = await boot({ url: A })
    await ready(audio)

    audio.setYouTubeUrl(PLAYLIST_FROM_C)
    audio.playSound("youtube", 0.5)
    expect(player.loadPlaylist).toHaveBeenCalledWith({ list: "PLtestplaylist", listType: "playlist" })
    // The playlist comes in on its first entry
    player.playlist = ["aaaaaaaaaaa", "bbbbbbbbbbb", "ccccccccccc"]
    player.playlistIndex = 0
    player.videoId = "aaaaaaaaaaa"
    vi.advanceTimersByTime(500)
    expect(player.playVideoAt).toHaveBeenCalledWith(2)
  })

  it("does not jump when the playlist already started on the chosen video", async () => {
    vi.useFakeTimers()
    const audio = await boot({ url: A })
    await ready(audio)
    audio.setYouTubeUrl("https://www.youtube.com/watch?v=ccccccccccc&list=PLtestplaylist&index=3")
    audio.playSound("youtube", 0.5)
    expect(player.loadPlaylist).toHaveBeenCalledWith({ list: "PLtestplaylist", listType: "playlist", index: 2 })
    player.playlist = ["aaaaaaaaaaa", "bbbbbbbbbbb", "ccccccccccc"]
    player.playlistIndex = 2
    player.videoId = "ccccccccccc"
    vi.advanceTimersByTime(2000)
    expect(player.playVideoAt).not.toHaveBeenCalled()
  })

  it("stands down when the user presses Next before the playlist arrives", async () => {
    vi.useFakeTimers()
    const audio = await boot({ url: A })
    await ready(audio)
    audio.setYouTubeUrl(PLAYLIST_FROM_C)
    audio.playSound("youtube", 0.5)
    audio.nextYouTubeTrack()
    player.playlist = ["aaaaaaaaaaa", "bbbbbbbbbbb", "ccccccccccc"]
    player.playlistIndex = 1
    player.videoId = "bbbbbbbbbbb"
    vi.advanceTimersByTime(11_000)
    expect(player.playVideoAt).not.toHaveBeenCalled()
  })
})

