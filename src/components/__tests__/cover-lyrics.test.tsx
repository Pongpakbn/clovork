import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import { CoverLyrics, type LyricClock } from "@/components/timer/player-skins"

// Lines 0.6s apart, like fast rap verses.
const LRC = "[00:10.00] line one\n[00:10.60] line two\n[00:11.20] line three\n[00:11.80] line four"

describe("CoverLyrics timing", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ synced: LRC }), { status: 200 })))
  })
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it("uses the unrounded time (plus a small lead) when paused", async () => {
    // 10.4s + 0.25s lead = 10.65s -> line two. A whole-second clock (10s) would still show line one.
    const clock: LyricClock = { time: 10.4, at: 0, playing: false }
    render(<CoverLyrics title="Rap Song A" duration={200} position={10} clock={clock} />)
    expect(await screen.findByText("line two")).toBeDefined()
  })

  it("does not flick back when a poll reads a stale time", async () => {
    let now = 1000
    vi.spyOn(performance, "now").mockImplementation(() => now)
    const { rerender } = render(<CoverLyrics title="Rap Song D" duration={200} position={10} clock={{ time: 10.3, at: 1000, playing: true }} />)
    expect(await screen.findByText("line two")).toBeDefined()
    // 700ms later the counted time is 11.0 + 0.25 lead -> line three.
    now = 1700
    // Line four only shows (as the upcoming line) once line three is current.
    expect(await screen.findByText("line four")).toBeDefined()
    // The next poll still reports the old 10.3 (YouTube's time moves in steps): stay on line three.
    rerender(<CoverLyrics title="Rap Song D" duration={200} position={10} clock={{ time: 10.3, at: 1700, playing: true }} />)
    await new Promise(r => setTimeout(r, 200))
    expect(screen.queryByText("line two")).toBeNull()
    expect(screen.queryByText("line four")).not.toBeNull()
  })

  it("keeps advancing between polls while playing", async () => {
    render(<CoverLyrics title="Rap Song B" duration={200} position={10} clock={{ time: 10, at: performance.now(), playing: true }} />)
    expect(await screen.findByText("line one")).toBeDefined()
    // No new poll arrives, yet once 1.2s have passed the line has moved on by the elapsed time.
    const start = performance.now()
    vi.spyOn(performance, "now").mockImplementation(() => start + 1200)
    expect(await screen.findByText("line three")).toBeDefined()
  })
})

describe("CoverLyrics timing control", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ synced: LRC }), { status: 200 })))
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it("nudges by a step and resets from the middle button", async () => {
    const onOffset = vi.fn()
    render(<CoverLyrics title="Rap Song C" duration={200} position={10} clock={{ time: 10, at: 0, playing: false }} offset={-0.5} onOffset={onOffset} />)
    await screen.findByText("line one")
    screen.getByRole("button", { name: "Show lyrics earlier" }).click()
    screen.getByRole("button", { name: "Show lyrics later" }).click()
    screen.getByRole("button", { name: /Reset/ }).click()
    expect(onOffset.mock.calls).toEqual([[-0.75], [-0.25], [0]])
  })
})
