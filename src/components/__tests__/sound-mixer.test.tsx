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
const Q2_URL = "https://www.youtube.com/watch?v=QUEUEVIDEO2"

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

describe("SoundMixer YouTube link + queue", () => {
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

  it("Enter in the queue field adds the link to the queue", async () => {
    renderMixer()
    await screen.findByDisplayValue(MAIN_URL)
    const input = screen.getByLabelText("Queue link") as HTMLInputElement
    fireEvent.change(input, { target: { value: Q1_URL } })
    fireEvent.submit(input.closest("form")!)
    expect(storedSettings().youtubeQueue).toEqual([Q1_URL])
    expect((screen.getByLabelText("Queue link") as HTMLInputElement).value).toBe("")
  })

  it("queue rejects duplicates of the main link and of queued entries", async () => {
    localStorage.setItem(
      KEYS.settings,
      JSON.stringify({
        youtubeEnabled: true,
        youtubeUrl: MAIN_URL,
        youtubeQueue: [Q1_URL],
      }),
    )
    renderMixer()
    const input = (await screen.findByLabelText("Queue link")) as HTMLInputElement
    await screen.findByTitle(Q1_URL)
    // Same video as the main link, different spelling
    fireEvent.change(input, { target: { value: "https://youtu.be/MAINVIDEO01" } })
    fireEvent.submit(input.closest("form")!)
    expect(storedSettings().youtubeQueue).toEqual([Q1_URL])
    expect(toast.error).toHaveBeenCalledWith("That's already the main link")
    // Exact duplicate of a queued entry
    fireEvent.change(input, { target: { value: Q1_URL } })
    fireEvent.submit(input.closest("form")!)
    expect(storedSettings().youtubeQueue).toEqual([Q1_URL])
    expect(toast.error).toHaveBeenCalledWith("That link is already in the queue")
  })

  it("queue rejects links that aren't YouTube", async () => {
    renderMixer()
    await screen.findByDisplayValue(MAIN_URL)
    const input = screen.getByLabelText("Queue link") as HTMLInputElement
    fireEvent.change(input, { target: { value: "https://example.com/video" } })
    fireEvent.submit(input.closest("form")!)
    expect(storedSettings().youtubeQueue).toBeUndefined()
    expect(toast.error).toHaveBeenCalled()
  })

  it("move down and remove adjust the queue order", async () => {
    localStorage.setItem(
      KEYS.settings,
      JSON.stringify({
        youtubeEnabled: true,
        youtubeUrl: MAIN_URL,
        youtubeQueue: [Q1_URL, Q2_URL],
      }),
    )
    renderMixer()
    // The rows render only once settings sync from storage
    await screen.findByTitle(Q1_URL)
    // Move the first row (Q1) below Q2
    fireEvent.click(screen.getAllByLabelText("Move down")[0])
    expect(storedSettings().youtubeQueue).toEqual([Q2_URL, Q1_URL])
    // Removing the first row (now Q2) leaves Q1
    fireEvent.click(screen.getAllByLabelText("Remove")[0])
    expect(storedSettings().youtubeQueue).toEqual([Q1_URL])
  })
})
