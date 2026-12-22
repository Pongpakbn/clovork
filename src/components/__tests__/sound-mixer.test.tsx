import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, fireEvent, cleanup } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import type { ReactNode } from "react"

// Partial mock: keep the real module (store/types imports ALARM_SOUNDS from
// it) but replace the player-facing functions the mixer calls.
vi.mock("@/lib/audio", async importOriginal => {
  const actual = await importOriginal<typeof import("@/lib/audio")>()
  return {
    ...actual,
    playSound: vi.fn(),
    stopSound: vi.fn(),
    setVolume: vi.fn(),
    setYouTubeUrl: vi.fn(),
    playSavedYouTube: vi.fn(),
    cueYouTubeUrl: vi.fn(),
  }
})

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), message: vi.fn() },
}))

import { SoundMixer } from "@/components/timer/sound-mixer"
import { YouTubeLinkField } from "@/components/timer/youtube-link-field"
import { KEYS } from "@/lib/store/storage"
import { cueYouTubeUrl, playSavedYouTube } from "@/lib/audio"
import { toast } from "sonner"

// Fixture ids must be 11 chars — parseYouTubeUrl rejects shorter ones
const MAIN_URL = "https://www.youtube.com/watch?v=MAINVIDEO01"
const OTHER_URL = "https://youtu.be/OTHERVIDEO1"

function storedSettings() {
  return JSON.parse(localStorage.getItem(KEYS.settings) ?? "{}")
}

function renderWith(ui: ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  }
  return render(<>{ui}</>, { wrapper: Wrapper })
}

const renderMixer = (muted = false) => renderWith(<SoundMixer muted={muted} />)
const renderLinkField = (muted = false) => renderWith(<YouTubeLinkField muted={muted} />)

describe("YouTube link field", () => {
  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem(
      KEYS.settings,
      JSON.stringify({
        youtubeEnabled: true,
        youtubeUrl: MAIN_URL,
      }),
    )
    vi.mocked(playSavedYouTube).mockClear()
    vi.mocked(toast.success as ReturnType<typeof vi.fn>).mockClear()
    vi.mocked(toast.error as ReturnType<typeof vi.fn>).mockClear()
  })
  // vitest.config has no `globals: true` — RTL auto-cleanup never registers
  afterEach(() => {
    cleanup()
  })

  it("saving the link with Enter persists it and swaps playback", async () => {
    renderLinkField()
    // Wait for the settings sync (query resolves after mount; before it the
    // local state still holds defaults, so youtubeEnabled reads false)
    const input = (await screen.findByDisplayValue(MAIN_URL)) as HTMLInputElement
    fireEvent.change(input, { target: { value: OTHER_URL } })
    fireEvent.click(screen.getByRole("button", { name: "Save" }))
    expect(storedSettings().youtubeUrl).toBe(OTHER_URL)
    expect(playSavedYouTube).toHaveBeenCalled()
    expect(toast.success).toHaveBeenCalledWith("YouTube link saved")
  })

  it("a link saved while muted is cued for unmute instead of played", async () => {
    renderLinkField(true)
    const input = (await screen.findByDisplayValue(MAIN_URL)) as HTMLInputElement
    fireEvent.change(input, { target: { value: OTHER_URL } })
    fireEvent.click(screen.getByRole("button", { name: "Save" }))
    expect(cueYouTubeUrl).toHaveBeenCalledWith(OTHER_URL)
    expect(playSavedYouTube).not.toHaveBeenCalled()
  })

  it("rejects a non-YouTube link without saving", async () => {
    renderLinkField()
    const input = (await screen.findByDisplayValue(MAIN_URL)) as HTMLInputElement
    fireEvent.change(input, { target: { value: "https://example.com/video" } })
    fireEvent.submit(input.closest("form")!)
    expect(storedSettings().youtubeUrl).toBe(MAIN_URL)
    expect(playSavedYouTube).not.toHaveBeenCalled()
    expect(toast.error).toHaveBeenCalled()
  })
})

describe("SoundMixer tray", () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => cleanup())

  it("lists the ambient sounds only — YouTube is music and lives behind the Music button", async () => {
    renderMixer()
    for (const name of ["Rain", "Cafe", "Fireplace", "Lofi Music"]) {
      expect(await screen.findByRole("button", { name: `Toggle ${name}` })).toBeTruthy()
    }
    expect(screen.queryByRole("button", { name: "Toggle YouTube" })).toBeNull()
    expect(screen.queryByLabelText("YouTube link")).toBeNull()
  })
})
