import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, fireEvent, cleanup } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"

vi.mock("@/lib/audio", async importOriginal => {
  const actual = await importOriginal<typeof import("@/lib/audio")>()
  return { ...actual, setYouTubeUrl: vi.fn(), playSavedYouTube: vi.fn(), cueYouTubeUrl: vi.fn() }
})
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), message: vi.fn() } }))

import { SearchDialog } from "@/components/timer/search-dialog"
import { KEYS } from "@/lib/store/storage"
import { cueYouTubeUrl, playSavedYouTube } from "@/lib/audio"

const LINK = "https://www.youtube.com/watch?v=LINKVIDEO01"

function renderDialog(muted = false) {
  const onOpenChange = vi.fn()
  const qc = new QueryClient()
  render(
    <QueryClientProvider client={qc}>
      <SearchDialog open onOpenChange={onOpenChange} onPlay={vi.fn()} muted={muted} />
    </QueryClientProvider>,
  )
  return onOpenChange
}

describe("SearchDialog single box", () => {
  beforeEach(() => {
    localStorage.clear()
    vi.clearAllMocks()
  })
  afterEach(cleanup)

  it("saves and plays a pasted link instead of searching", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch")
    const onOpenChange = renderDialog()
    fireEvent.change(screen.getByLabelText("Search YouTube or paste a link"), { target: { value: LINK } })
    fireEvent.click(screen.getByRole("button", { name: "Play link" }))
    expect(JSON.parse(localStorage.getItem(KEYS.settings) ?? "{}").youtubeUrl).toBe(LINK)
    expect(playSavedYouTube).toHaveBeenCalled()
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it("a link saved while muted is cued for unmute instead of played", () => {
    renderDialog(true)
    fireEvent.change(screen.getByLabelText("Search YouTube or paste a link"), { target: { value: LINK } })
    fireEvent.click(screen.getByRole("button", { name: "Play link" }))
    expect(cueYouTubeUrl).toHaveBeenCalledWith(LINK)
    expect(playSavedYouTube).not.toHaveBeenCalled()
  })

  it("shows Search for ordinary text", () => {
    renderDialog()
    fireEvent.change(screen.getByLabelText("Search YouTube or paste a link"), { target: { value: "lofi beats" } })
    expect(screen.getByRole("button", { name: "Search" })).toBeTruthy()
  })
})
