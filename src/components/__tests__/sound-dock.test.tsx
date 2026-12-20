import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, fireEvent, cleanup } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import type { ReactNode } from "react"

vi.mock("@/lib/audio", async importOriginal => {
  const actual = await importOriginal<typeof import("@/lib/audio")>()
  return { ...actual, playSound: vi.fn(), stopSound: vi.fn(), setVolume: vi.fn() }
})

import { SoundDock } from "@/components/timer/sound-dock"
import { SessionStateProvider } from "@/hooks/use-session-state"
import { KEYS } from "@/lib/store/storage"
import { stopSound } from "@/lib/audio"

function renderDock() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={qc}>
        <SessionStateProvider>{children}</SessionStateProvider>
      </QueryClientProvider>
    )
  }
  return render(<SoundDock />, { wrapper: Wrapper })
}

describe("SoundDock", () => {
  beforeEach(() => {
    localStorage.clear()
    vi.mocked(stopSound).mockClear()
  })
  afterEach(() => cleanup())

  it("shows only the sounds that are on, and a Sounds button when none are", async () => {
    renderDock()
    expect(await screen.findByRole("button", { name: "Ambient sounds" })).toBeTruthy()
    expect(screen.queryByRole("button", { name: /Turn off/ })).toBeNull()
    cleanup()

    localStorage.setItem(KEYS.settings, JSON.stringify({ rainEnabled: true, fireEnabled: true }))
    renderDock()
    expect(await screen.findByRole("button", { name: "Turn off Rain" })).toBeTruthy()
    expect(screen.getByRole("button", { name: "Turn off Fireplace" })).toBeTruthy()
    expect(screen.queryByRole("button", { name: "Turn off Cafe" })).toBeNull()
  })

  it("clicking a sound's picture turns it off", async () => {
    localStorage.setItem(KEYS.settings, JSON.stringify({ rainEnabled: true }))
    renderDock()
    fireEvent.click(await screen.findByRole("button", { name: "Turn off Rain" }))
    expect(stopSound).toHaveBeenCalledWith("rain")
    expect(screen.queryByRole("button", { name: "Turn off Rain" })).toBeNull()
  })
})
