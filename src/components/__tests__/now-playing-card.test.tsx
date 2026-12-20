import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import type { ReactNode } from "react"

// Partial mock: keep the real module (store/types imports ALARM_SOUNDS from
// it) but replace the player-facing functions the card calls.
vi.mock("@/lib/audio", async importOriginal => {
  const actual = await importOriginal<typeof import("@/lib/audio")>()
  return {
    ...actual,
    getYouTubePlayerInfo: vi.fn(() => null),
    youTubeLoadedRefKey: vi.fn(() => null),
    toggleYouTubePlayback: vi.fn(),
    seekYouTubeTo: vi.fn(),
    nextYouTubeTrack: vi.fn(() => false),
    previousYouTubeTrack: vi.fn(() => false),
    restartYouTubeTrack: vi.fn(),
    playYouTubeUrl: vi.fn(() => true),
    startYouTubeRadio: vi.fn(() => true),
  }
})

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), message: vi.fn() },
}))

import { NowPlayingCard } from "@/components/timer/now-playing-card"
import { KEYS } from "@/lib/store/storage"
import {
  getYouTubePlayerInfo,
  playYouTubeUrl,
  restartYouTubeTrack,
  startYouTubeRadio,
  toggleYouTubePlayback,
  nextYouTubeTrack,
  previousYouTubeTrack,
  youTubeLoadedRefKey,
} from "@/lib/audio"

const INFO = {
  playing: true,
  currentTime: 42,
  duration: 212,
  title: "Test Track",
  videoId: "dQw4w9WgXcQ",
  isPlaylist: false,
  loadedRefKey: "v:dQw4w9WgXcQ",
}

const MAIN_URL = "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
const Q1_URL = "https://youtu.be/QUEUEVIDEO1"
const Q2_URL = "https://www.youtube.com/watch?v=QUEUEVIDEO2"

function renderCard(muted = false) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  }
  return render(<NowPlayingCard muted={muted} />, { wrapper: Wrapper })
}

describe("NowPlayingCard", () => {
  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem(
      KEYS.settings,
      JSON.stringify({
        youtubeEnabled: true,
        playerSkin: "spotify",
        youtubeUrl: MAIN_URL,
      }),
    )
    vi.mocked(getYouTubePlayerInfo).mockReset()
    vi.mocked(getYouTubePlayerInfo).mockReturnValue(null)
    vi.mocked(youTubeLoadedRefKey).mockReset()
    vi.mocked(youTubeLoadedRefKey).mockReturnValue(null)
    vi.mocked(toggleYouTubePlayback).mockClear()
    vi.mocked(nextYouTubeTrack).mockClear()
    vi.mocked(previousYouTubeTrack).mockClear()
    vi.mocked(restartYouTubeTrack).mockClear()
    vi.mocked(playYouTubeUrl).mockClear()
    vi.mocked(startYouTubeRadio).mockClear()
  })
  // vitest.config has no `globals: true` — RTL auto-cleanup never registers
  afterEach(() => {
    cleanup()
  })

  it("shows a loading skeleton before the player reports state", async () => {
    renderCard()
    expect((await screen.findAllByText("Loading…")).length).toBeGreaterThan(0)
    expect((screen.getByLabelText("Play") as HTMLButtonElement).disabled).toBe(true)
    expect((screen.getByLabelText("Next track") as HTMLButtonElement).disabled).toBe(true)
  })

  it("renders title, clock times and playlist controls from player info", async () => {
    vi.mocked(getYouTubePlayerInfo).mockReturnValue({ ...INFO, isPlaylist: true })
    renderCard()
    expect((await screen.findAllByText("Test Track")).length).toBeGreaterThan(0)
    expect(screen.getByText("00:42 / 03:32")).toBeDefined()
    expect(screen.getByLabelText("Pause")).toBeDefined()
    expect(screen.getByLabelText("Next track")).toBeDefined()
  })

  it("next on a single video with a queue plays the first queue entry", async () => {
    localStorage.setItem(
      KEYS.settings,
      JSON.stringify({
        youtubeEnabled: true,
        playerSkin: "spotify",
        youtubeUrl: MAIN_URL,
        youtubeQueue: [Q1_URL, Q2_URL],
      }),
    )
    vi.mocked(getYouTubePlayerInfo).mockReturnValue(INFO)
    renderCard()
    fireEvent.click(await screen.findByLabelText("Next track"))
    expect(playYouTubeUrl).toHaveBeenCalledWith(Q1_URL)
    expect(startYouTubeRadio).not.toHaveBeenCalled()
  })

  it("next from the last queue entry hands off to the radio instead of replaying the main link", async () => {
    localStorage.setItem(
      KEYS.settings,
      JSON.stringify({
        youtubeEnabled: true,
        playerSkin: "spotify",
        youtubeUrl: MAIN_URL,
        youtubeQueue: [Q1_URL],
      }),
    )
    vi.mocked(getYouTubePlayerInfo).mockReturnValue({ ...INFO, loadedRefKey: "v:QUEUEVIDEO1" })
    renderCard()
    fireEvent.click(await screen.findByLabelText("Next track"))
    expect(playYouTubeUrl).not.toHaveBeenCalled()
    expect(startYouTubeRadio).toHaveBeenCalled()
  })

  it("next uses the live loaded key, not the stale polled snapshot", async () => {
    // Two presses within one 500ms poll: the snapshot still reports the main
    // video while the player has actually loaded Q1 — the second press must
    // advance to Q2, not replay Q1.
    localStorage.setItem(
      KEYS.settings,
      JSON.stringify({
        youtubeEnabled: true,
        playerSkin: "spotify",
        youtubeUrl: MAIN_URL,
        youtubeQueue: [Q1_URL, Q2_URL],
      }),
    )
    vi.mocked(getYouTubePlayerInfo).mockReturnValue(INFO) // stale snapshot
    vi.mocked(youTubeLoadedRefKey).mockReturnValue("v:QUEUEVIDEO1") // live truth
    renderCard()
    fireEvent.click(await screen.findByLabelText("Next track"))
    expect(playYouTubeUrl).toHaveBeenCalledWith(Q2_URL)
  })

  it("next with an empty queue starts the radio mix", async () => {
    vi.mocked(getYouTubePlayerInfo).mockReturnValue(INFO)
    renderCard()
    fireEvent.click(await screen.findByLabelText("Next track"))
    expect(startYouTubeRadio).toHaveBeenCalledTimes(1)
    expect(playYouTubeUrl).not.toHaveBeenCalled()
  })

  it("next on a saved playlist advances inside the player", async () => {
    vi.mocked(getYouTubePlayerInfo).mockReturnValue({ ...INFO, isPlaylist: true })
    renderCard()
    fireEvent.click(await screen.findByLabelText("Next track"))
    expect(nextYouTubeTrack).toHaveBeenCalledTimes(1)
    expect(playYouTubeUrl).not.toHaveBeenCalled()
    expect(startYouTubeRadio).not.toHaveBeenCalled()
  })

  it("previous on a playlist steps back inside the player", async () => {
    vi.mocked(getYouTubePlayerInfo).mockReturnValue({ ...INFO, isPlaylist: true })
    renderCard()
    fireEvent.click(await screen.findByLabelText("Previous track"))
    expect(previousYouTubeTrack).toHaveBeenCalledTimes(1)
    expect(playYouTubeUrl).not.toHaveBeenCalled()
    expect(startYouTubeRadio).not.toHaveBeenCalled()
  })

  it("previous on the first link restarts it instead of wrapping to the last queue entry", async () => {
    localStorage.setItem(
      KEYS.settings,
      JSON.stringify({
        youtubeEnabled: true,
        playerSkin: "spotify",
        youtubeUrl: MAIN_URL,
        youtubeQueue: [Q1_URL, Q2_URL],
      }),
    )
    vi.mocked(getYouTubePlayerInfo).mockReturnValue(INFO)
    renderCard()
    fireEvent.click(await screen.findByLabelText("Previous track"))
    expect(playYouTubeUrl).not.toHaveBeenCalled()
    expect(restartYouTubeTrack).toHaveBeenCalled()
  })

  it("previous from the first queue entry steps back back to the main link", async () => {
    localStorage.setItem(
      KEYS.settings,
      JSON.stringify({
        youtubeEnabled: true,
        playerSkin: "spotify",
        youtubeUrl: MAIN_URL,
        youtubeQueue: [Q1_URL],
      }),
    )
    vi.mocked(getYouTubePlayerInfo).mockReturnValue({ ...INFO, loadedRefKey: "v:QUEUEVIDEO1" })
    vi.mocked(youTubeLoadedRefKey).mockReturnValue("v:QUEUEVIDEO1")
    renderCard()
    fireEvent.click(await screen.findByLabelText("Previous track"))
    expect(playYouTubeUrl).toHaveBeenCalledWith(MAIN_URL)
  })

  it("previous on a lone single video restarts the current track", async () => {
    vi.mocked(getYouTubePlayerInfo).mockReturnValue(INFO)
    renderCard()
    fireEvent.click(await screen.findByLabelText("Previous track"))
    expect(restartYouTubeTrack).toHaveBeenCalledTimes(1)
    expect(playYouTubeUrl).not.toHaveBeenCalled()
    expect(startYouTubeRadio).not.toHaveBeenCalled()
  })

  it("a player with nothing loaded shows the error line and disables controls", async () => {
    vi.mocked(getYouTubePlayerInfo).mockReturnValue({ ...INFO, playing: false, title: "", videoId: null })
    renderCard()
    expect((await screen.findAllByText("Can't play this link")).length).toBeGreaterThan(0)
    expect((screen.getByLabelText("Play") as HTMLButtonElement).disabled).toBe(true)
    expect((screen.getByLabelText("Next track") as HTMLButtonElement).disabled).toBe(true)
  })

  it("play button toggles playback through the audio module", async () => {
    vi.mocked(getYouTubePlayerInfo).mockReturnValue(INFO)
    renderCard()
    fireEvent.click(await screen.findByLabelText("Pause"))
    expect(toggleYouTubePlayback).toHaveBeenCalledTimes(1)
  })

  it("stays hidden when the YouTube sound is disabled", async () => {
    localStorage.setItem(
      KEYS.settings,
      JSON.stringify({
        youtubeEnabled: false,
        youtubeUrl: MAIN_URL,
      }),
    )
    renderCard()
    await waitFor(() => {
      expect(screen.queryByText("Loading…")).toBeNull()
    })
  })

  it("stays hidden when muted", async () => {
    renderCard(true)
    await waitFor(() => {
      expect(screen.queryByText("Loading…")).toBeNull()
    })
  })

  it("stays hidden when the saved link isn't a YouTube URL", async () => {
    localStorage.setItem(
      KEYS.settings,
      JSON.stringify({
        youtubeEnabled: true,
        playerSkin: "spotify",
        youtubeUrl: "https://example.com/not-youtube",
      }),
    )
    renderCard()
    await waitFor(() => {
      expect(screen.queryByText("Loading…")).toBeNull()
    })
  })
})

// The queue panel (Show queue, add link, reorder) was removed with the Cover redesign; the queue
// itself still drives Next, which the "next ..." tests above cover.
