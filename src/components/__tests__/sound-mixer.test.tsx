import { describe, it, expect, beforeEach, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { SoundMixer } from "@/components/timer/sound-mixer"

function renderMixer() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SoundMixer muted={false} />
    </QueryClientProvider>,
  )
}

describe("SoundMixer tray", () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => cleanup())

  it("lists the ambient sounds only — YouTube is music and lives behind the Music button", async () => {
    renderMixer()
    for (const name of ["Rain", "Cafe", "Fireplace", "Lofi Music"]) {
      expect(await screen.findByRole("button", { name: `Toggle ${name}` })).toBeTruthy()
    }
    expect(screen.queryByRole("button", { name: "Toggle YouTube" })).toBeNull()
  })
})
