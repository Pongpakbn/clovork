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
    playYouTubeUrl: vi.fn(() => true),
  }
})

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), message: vi.fn() },
}))

import { SoundMixer } from "@/components/timer/sound-mixer"
import { KEYS } from "@/lib/store/storage"
import { playYouTubeUrl } from "@/lib/audio"
import { toast } from "sonner"

// Fixture ids must be 11 chars — parseYouTubeUrl rejects shorter ones
const MAIN_URL = "https://www.youtube.com/watch?v=MAINVIDEO01"
const Q1_URL = "https://youtu.be/QUEUEVIDEO1"

function storedSettings() {
  return JSON.parse(localStorage.getItem(KEYS.settings) ?? "{}")
}

function renderMixer(muted = false) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  }
  return render(<SoundMixer muted={muted} />, { wrapper: Wrapper })
}

describe("SoundMixer YouTube link", () => {
  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem(
      KEYS.settings,
      JSON.stringify({
        youtubeEnabled: true,
        youtubeUrl: MAIN_URL,
      }),
    )
    vi.mocked(playYouTubeUrl).mockClear()
    vi.mocked(toast.success as ReturnType<typeof vi.fn>).mockClear()
    vi.mocked(toast.error as ReturnType<typeof vi.fn>).mockClear()
  })
  // vitest.config has no `globals: true` — RTL auto-cleanup never registers
  afterEach(() => {
    cleanup()
  })

  it("saving the link with Enter persists it and swaps playback", async () => {
    renderMixer()
    // Wait for the settings sync (query resolves after mount; before it the
    // local state still holds defaults, so youtubeEnabled reads false)
    const input = (await screen.findByDisplayValue(MAIN_URL)) as HTMLInputElement
    fireEvent.change(input, { target: { value: Q1_URL } })
    fireEvent.click(screen.getByRole("button", { name: "Save" }))
    expect(storedSettings().youtubeUrl).toBe(Q1_URL)
    expect(playYouTubeUrl).toHaveBeenCalledWith(Q1_URL)
    expect(toast.success).toHaveBeenCalledWith("YouTube link saved")
  })

  it("rejects a non-YouTube link without saving", async () => {
    renderMixer()
    const input = (await screen.findByDisplayValue(MAIN_URL)) as HTMLInputElement
    fireEvent.change(input, { target: { value: "https://example.com/video" } })
    fireEvent.submit(input.closest("form")!)
    expect(storedSettings().youtubeUrl).toBe(MAIN_URL)
    expect(playYouTubeUrl).not.toHaveBeenCalled()
    expect(toast.error).toHaveBeenCalled()
  })
})
