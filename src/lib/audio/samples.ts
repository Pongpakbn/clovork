// Recorded ambience loops for rain / cafe / fire (public/sounds/, see the
// README there for sources and licenses). Each file is fetched and decoded
// once, then turned into a seamless loop: a plain looped recording clicks or
// jumps where its end meets its start, so the tail is crossfaded into the
// head instead.

export type SampleType = "rain" | "cafe" | "fire"

export const SAMPLE_URLS: Record<SampleType, string> = {
  rain: "/sounds/rain.mp3",
  cafe: "/sounds/cafe.mp3",
  fire: "/sounds/fire.mp3",
}

// Level trims so the three recordings sit at a similar loudness for the same
// slider position. Measured in Chrome (decoded, channel RMS): rain -35 dB,
// cafe -19.5 dB, fire -49.8 dB with peaks near -6 dB. Rain and cafe land at
// the same level; fire is set a few dB lower on average because its pops read
// louder than its RMS, and the soft clipper below catches those pops.
export const SAMPLE_TRIM: Record<SampleType, number> = {
  rain: 2.8,
  cafe: 0.47,
  fire: 6,
}

/**
 * Transparent below 0.6, then a tanh knee towards 1 — rounds off the rare
 * peaks a trim pushes past full scale (fire's pops) instantly, without the
 * automatic make-up gain a DynamicsCompressorNode would add.
 */
export function createSoftClipper(ctx: BaseAudioContext): WaveShaperNode {
  const shaper = ctx.createWaveShaper()
  const n = 2048
  const knee = 0.6
  const curve = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 4 - 2 // input range ±2
    const a = Math.abs(x)
    curve[i] = Math.sign(x) * (a < knee ? a : knee + (1 - knee) * Math.tanh((a - knee) / (1 - knee)))
  }
  shaper.curve = curve
  return shaper
}

// Crossfade length at the loop point. Long enough to hide a change in
// texture (a passing voice, a gust), short relative to the recordings.
const LOOP_FADE_SECONDS = 2

/**
 * Build a seamless loop from raw channel data: the last `fade` samples are
 * removed and blended into the first `fade` with an equal-power crossfade, so
 * the loop's last sample flows straight into its first. Pure — returns new
 * arrays of length `length - fade`.
 */
export function seamlessLoop(channels: Float32Array[], fade: number): Float32Array<ArrayBuffer>[] {
  const length = channels[0]?.length ?? 0
  // Never eat more than a quarter of the clip
  const f = Math.max(0, Math.min(Math.floor(fade), Math.floor(length / 4)))
  return channels.map((input) => {
    const out = new Float32Array(length - f)
    out.set(input.subarray(0, length - f))
    for (let i = 0; i < f; i++) {
      const t = (i / f) * (Math.PI / 2)
      out[i] = input[i] * Math.sin(t) + input[length - f + i] * Math.cos(t)
    }
    return out
  })
}

const decoded = new Map<SampleType, Promise<AudioBuffer>>()

/**
 * The looped buffer for a sound. Cached per type (an AudioBuffer isn't tied
 * to the context that decoded it). A failure isn't cached, so a later toggle
 * retries — the caller falls back to the synthesized sound meanwhile.
 */
export function loadSample(ctx: AudioContext, type: SampleType): Promise<AudioBuffer> {
  const hit = decoded.get(type)
  if (hit) return hit
  const p = fetch(SAMPLE_URLS[type])
    .then((res) => {
      if (!res.ok) throw new Error(`${SAMPLE_URLS[type]}: HTTP ${res.status}`)
      return res.arrayBuffer()
    })
    .then((bytes) => ctx.decodeAudioData(bytes))
    .then((buffer) => {
      const channels = Array.from({ length: buffer.numberOfChannels }, (_, c) => buffer.getChannelData(c))
      const looped = seamlessLoop(channels, LOOP_FADE_SECONDS * buffer.sampleRate)
      const out = ctx.createBuffer(buffer.numberOfChannels, looped[0].length, buffer.sampleRate)
      looped.forEach((data, c) => out.copyToChannel(data, c))
      return out
    })
  p.catch(() => decoded.delete(type))
  decoded.set(type, p)
  return p
}
