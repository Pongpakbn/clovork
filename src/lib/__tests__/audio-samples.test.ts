import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { seamlessLoop } from "@/lib/audio/samples"

vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }))

describe("seamlessLoop", () => {
  it("drops the fade length and blends the tail into the head", () => {
    const input = Float32Array.from({ length: 100 }, (_, i) => i)
    const [out] = seamlessLoop([input], 10)
    expect(out).toHaveLength(90)
    // First sample is all tail (cos(0) = 1): the loop's end (89) runs straight on into 90
    expect(out[0]).toBeCloseTo(90)
    // Past the fade the original is untouched, right up to the new end
    expect(out[10]).toBe(10)
    expect(out[89]).toBe(89)
  })

  it("never eats more than a quarter of a short clip", () => {
    const [out] = seamlessLoop([new Float32Array(40)], 1000)
    expect(out).toHaveLength(30)
  })

  it("treats every channel the same", () => {
    const l = Float32Array.from({ length: 20 }, () => 1)
    const r = Float32Array.from({ length: 20 }, () => -1)
    const [a, b] = seamlessLoop([l, r], 4)
    expect(a).toHaveLength(16)
    expect(b).toHaveLength(16)
    expect(b[0]).toBeCloseTo(-a[0])
  })
})

// A minimal AudioContext: enough nodes for playSound and the synth fallback.
class FakeParam {
  value = 0
  setValueAtTime() {}
  linearRampToValueAtTime() {}
  cancelScheduledValues() {}
}
class FakeNode {
  frequency = new FakeParam()
  Q = new FakeParam()
  gain = new FakeParam()
  type = ""
  buffer: unknown = null
  loop = false
  connect() {}
  disconnect() {}
  start = vi.fn()
  stop() {}
}
class FakeAudioContext {
  static instances: FakeAudioContext[] = []
  state = "running"
  sampleRate = 100
  currentTime = 0
  destination = {}
  sources: FakeNode[] = []
  constructor() { FakeAudioContext.instances.push(this) }
  resume() { return Promise.resolve() }
  close() { this.state = "closed"; return Promise.resolve() }
  createGain() { return new FakeNode() }
  createBiquadFilter() { return new FakeNode() }
  createOscillator() { return new FakeNode() }
  createWaveShaper() { return new FakeNode() }
  createBufferSource() { const n = new FakeNode(); this.sources.push(n); return n }
  createBuffer(channels: number, length: number) {
    const data = Array.from({ length: channels }, () => new Float32Array(length))
    return {
      numberOfChannels: channels, length, sampleRate: 100,
      getChannelData: (c: number) => data[c],
      copyToChannel: (src: Float32Array, c: number) => data[c].set(src),
    }
  }
  decodeAudioData() { return Promise.resolve(this.createBuffer(1, 1000)) }
}

const flush = () => new Promise(r => setTimeout(r, 0))

describe("playSound with recorded samples", () => {
  beforeEach(() => {
    vi.resetModules()
    FakeAudioContext.instances = []
    vi.stubGlobal("AudioContext", FakeAudioContext)
  })
  afterEach(() => vi.unstubAllGlobals())

  it("plays the recorded loop as one looping buffer source", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)) })))
    const { playSound } = await import("@/lib/audio")
    playSound("rain", 0.5)
    await flush()
    const ctx = FakeAudioContext.instances[0]
    // Synth rain makes 3 noise sources; the sample path makes exactly one looped source
    expect(ctx.sources).toHaveLength(1)
    expect(ctx.sources[0].loop).toBe(true)
    expect(ctx.sources[0].start).toHaveBeenCalled()
  })

  it("falls back to the synthesized sound when the file is missing", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve({ ok: false, status: 404 })))
    vi.spyOn(console, "warn").mockImplementation(() => {})
    const { playSound } = await import("@/lib/audio")
    playSound("rain", 0.5)
    await flush()
    expect(FakeAudioContext.instances[0].sources.length).toBe(3)
  })

  it("starts nothing when the sound was stopped before the file loaded", async () => {
    let release!: () => void
    vi.stubGlobal("fetch", vi.fn(() => new Promise(r => {
      release = () => r({ ok: true, arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)) })
    })))
    vi.useFakeTimers()
    try {
      const { playSound, stopSound } = await import("@/lib/audio")
      playSound("fire", 0.5)
      stopSound("fire")
      vi.advanceTimersByTime(700) // fade-out teardown
      vi.useRealTimers()
      release()
      await flush()
      expect(FakeAudioContext.instances[0].sources).toHaveLength(0)
    } finally {
      vi.useRealTimers()
    }
  })
})
