import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"

const toastError = vi.fn()
vi.mock("sonner", () => ({ toast: { error: (...a: unknown[]) => toastError(...a), success: vi.fn() } }))

class FakeAudio {
  static instances: FakeAudio[] = []
  static nextPlay: () => Promise<void> = () => Promise.resolve()
  volume = 1
  loop = false
  play = vi.fn(() => FakeAudio.nextPlay())
  pause = vi.fn()
  load = vi.fn()
  removeAttribute = vi.fn()
  addEventListener = vi.fn()
  constructor(public src: string) {
    FakeAudio.instances.push(this)
  }
}

const notAllowed = () => Promise.reject(new DOMException("autoplay blocked", "NotAllowedError"))
const flush = () => new Promise(r => setTimeout(r, 0))

describe("lofi stream", () => {
  beforeEach(() => {
    vi.resetModules()
    toastError.mockClear()
    FakeAudio.instances = []
    vi.stubGlobal("Audio", FakeAudio)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("an autoplay refusal waits for a gesture instead of reporting the stream dead", async () => {
    const { playSound } = await import("@/lib/audio")
    FakeAudio.nextPlay = notAllowed
    playSound("lofi", 0.5)
    await flush()
    expect(toastError).not.toHaveBeenCalled()

    FakeAudio.nextPlay = () => Promise.resolve()
    window.dispatchEvent(new Event("pointerdown"))
    await flush()
    const [el] = FakeAudio.instances
    expect(el.play).toHaveBeenCalledTimes(2)
    // One-shot: later gestures don't replay
    window.dispatchEvent(new Event("pointerdown"))
    expect(el.play).toHaveBeenCalledTimes(2)
  })

  it("a stopped stream isn't resumed by the gesture", async () => {
    const { playSound, stopSound } = await import("@/lib/audio")
    FakeAudio.nextPlay = notAllowed
    playSound("lofi", 0.5)
    await flush()
    stopSound("lofi")
    window.dispatchEvent(new Event("keydown"))
    expect(FakeAudio.instances[0].play).toHaveBeenCalledTimes(1)
  })

  it("a real failure still reports", async () => {
    const { playSound } = await import("@/lib/audio")
    FakeAudio.nextPlay = () => Promise.reject(new DOMException("no source", "NotSupportedError"))
    playSound("lofi", 0.5)
    await flush()
    expect(toastError).toHaveBeenCalledWith("Lofi stream unavailable", expect.anything())
  })
})
