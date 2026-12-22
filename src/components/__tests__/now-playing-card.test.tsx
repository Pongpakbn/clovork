import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, fireEvent, cleanup, waitFor, act } from "@testing-library/react"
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
    stopSound: vi.fn(),
    playSavedYouTube: vi.fn(),
    cueYouTubeUrl: vi.fn(),
    setVolume: vi.fn(),
  }
})

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), message: vi.fn() }),
}))

import { NowPlayingCard } from "@/components/timer/now-playing-card"
import { KEYS } from "@/lib/store/storage"
import { setDockSlot } from "@/lib/dock-slot-store"
import { setYouTubeSearchOpen } from "@/lib/search-dialog-store"
import {
  getYouTubePlayerInfo,
  playYouTubeUrl,
  restartYouTubeTrack,
  startYouTubeRadio,
  stopSound,
  playSavedYouTube,
  cueYouTubeUrl,
  setVolume,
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

  it("next on a single video starts the radio mix", async () => {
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

  it("previous on a song picked from search returns to the saved link", async () => {
    vi.mocked(getYouTubePlayerInfo).mockReturnValue(INFO) // stale snapshot: still the saved link
    vi.mocked(youTubeLoadedRefKey).mockReturnValue("v:SEARCHPICK1") // live truth
    renderCard()
    fireEvent.click(await screen.findByLabelText("Previous track"))
    expect(playYouTubeUrl).toHaveBeenCalledWith(MAIN_URL)
    expect(restartYouTubeTrack).not.toHaveBeenCalled()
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

describe("turning the music off", () => {
  const save = (patch: Record<string, unknown>) =>
    localStorage.setItem(KEYS.settings, JSON.stringify({ youtubeEnabled: true, youtubeUrl: MAIN_URL, ...patch }))
  const saved = () => JSON.parse(localStorage.getItem(KEYS.settings)!)
  let slot: HTMLElement

  beforeEach(() => {
    localStorage.clear()
    vi.mocked(getYouTubePlayerInfo).mockReturnValue(INFO)
    vi.mocked(stopSound).mockClear()
    vi.mocked(playSavedYouTube).mockClear()
    slot = document.createElement("div")
    document.body.appendChild(slot)
    setDockSlot(slot)
  })
  afterEach(() => {
    cleanup()
    setDockSlot(null)
    slot.remove()
  })

  it.each([
    ["bottom bar", { playerSkin: "dock" }],
    ["top bar, lyrics only", { playerSkin: "island", playerLyricsOnly: true }],
    ["floating card", { playerSkin: "spotify" }],
    ["folded floating card", { playerSkin: "spotify", playerCollapsed: true }],
  ])("%s: stops playback and saves it, keeping the link", async (_name, patch) => {
    save(patch)
    renderCard()
    fireEvent.click(await screen.findByLabelText("Turn off music"))
    expect(stopSound).toHaveBeenCalledWith("youtube")
    expect(saved()).toMatchObject({ youtubeEnabled: false, youtubeUrl: MAIN_URL })
  })

  it("top bar: the expanded controls turn it off too", async () => {
    save({ playerSkin: "island" })
    renderCard()
    fireEvent.click(await screen.findByLabelText("Expand song island"))
    fireEvent.click(await screen.findByLabelText("Turn off music"))
    expect(saved().youtubeEnabled).toBe(false)
  })

  it("bottom bar: Play turns the saved music back on", async () => {
    save({ playerSkin: "dock", youtubeEnabled: false })
    renderCard()
    await screen.findByText("Music is off — press play to turn it on")
    expect(screen.queryByLabelText("Turn off music")).toBeNull()
    expect((screen.getByLabelText("Next track") as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(screen.getByLabelText("Play"))
    expect(playSavedYouTube).toHaveBeenCalledWith(0.5)
    expect(saved().youtubeEnabled).toBe(true)
  })

  it("bottom bar: Play stays disabled with no saved link or while muted", async () => {
    save({ playerSkin: "dock", youtubeEnabled: false, youtubeUrl: "" })
    renderCard()
    expect((await screen.findByLabelText("Play") as HTMLButtonElement).disabled).toBe(true)
    cleanup()
    save({ playerSkin: "dock", youtubeEnabled: false })
    renderCard(true)
    await screen.findByText("Sound is muted")
    expect((screen.getByLabelText("Play") as HTMLButtonElement).disabled).toBe(true)
  })
})

describe("search and volume", () => {
  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem(
      KEYS.settings,
      JSON.stringify({ youtubeEnabled: true, playerSkin: "spotify", youtubeUrl: MAIN_URL, masterVolume: 50 }),
    )
    vi.mocked(getYouTubePlayerInfo).mockReturnValue(INFO)
    vi.mocked(playYouTubeUrl).mockClear()
    vi.mocked(cueYouTubeUrl).mockClear()
    vi.mocked(setVolume).mockClear()
  })
  afterEach(() => {
    act(() => setYouTubeSearchOpen(false))
    cleanup()
    vi.unstubAllGlobals()
  })

  it("a search pick made while muted is cued for unmute, not dropped", async () => {
    const items = [{ id: "SEARCHPICK1", title: "Picked", channel: "Channel", thumb: "https://i.ytimg.com/x.jpg" }]
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ items }), { status: 200 })))
    renderCard(true)
    act(() => setYouTubeSearchOpen(true))
    fireEvent.change(await screen.findByLabelText("Search YouTube or paste a link"), { target: { value: "song" } })
    fireEvent.click(screen.getByText("Search"))
    fireEvent.click(await screen.findByTitle("Play: Picked"))
    expect(cueYouTubeUrl).toHaveBeenCalledWith("https://www.youtube.com/watch?v=SEARCHPICK1")
    expect(playYouTubeUrl).not.toHaveBeenCalled()
  })

  it("the volume slider reaches the player at once, scaled by the master volume", async () => {
    renderCard()
    await screen.findAllByText("Test Track")
    const slider = screen.getAllByRole("slider").find(el => el.getAttribute("aria-valuemax") === "100")!
    fireEvent.keyDown(slider, { key: "ArrowRight" })
    expect(setVolume).toHaveBeenCalledWith("youtube", 0.275) // 55% of a 50% master
  })
})
