"use client"

// Web Audio API ambient sound generators

import { toast } from "sonner"

type SoundType = "rain" | "cafe" | "fire" | "lofi"

interface AudioNodes {
  ctx: AudioContext
  gain: GainNode
  nodes: AudioNode[]
}

const contexts: Partial<Record<SoundType, AudioNodes>> = {}
let lofiAudio: HTMLAudioElement | null = null

// Live lofi stream. Cross-origin and inherently offline-unavailable —
// failures are surfaced (rate-limited) in playSound rather than swallowed.
const LOFI_STREAM_URL = "https://live.lofiradio.ru/mp3_128"
let lastLofiErrorAt = 0

// The autoplay policy can leave an AudioContext suspended until a user
// gesture happens; retrying the resume on every playSound call lets a later
// gesture revive a context that was created too early.
function resumeContext(ctx: AudioContext): void {
  if (ctx.state === "suspended") {
    ctx.resume().catch(() => {})
  }
}

// Crossfade length for seamless loop (in samples)
const CROSSFADE = 512

function createNoiseBuffer(ctx: AudioContext, type: "white" | "pink" | "brown"): AudioBuffer {
  const bufferSize = 4 * ctx.sampleRate // 4 seconds for smoother loop
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
  const data = buffer.getChannelData(0)

  if (type === "white") {
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1
    }
  } else if (type === "pink") {
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1
      b0 = 0.99886 * b0 + white * 0.0555179
      b1 = 0.99332 * b1 + white * 0.0750759
      b2 = 0.96900 * b2 + white * 0.1538520
      b3 = 0.86650 * b3 + white * 0.3104856
      b4 = 0.55000 * b4 + white * 0.5329522
      b5 = -0.7616 * b5 - white * 0.0168980
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11
      b6 = white * 0.115926
    }
  } else {
    let lastOut = 0
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1
      data[i] = (lastOut + 0.02 * white) / 1.02
      lastOut = data[i]
      data[i] *= 3.5
    }
  }

  // Apply crossfade window so the buffer loops seamlessly
  for (let i = 0; i < CROSSFADE; i++) {
    const t = i / CROSSFADE
    data[i] *= t                          // fade in start
    data[bufferSize - 1 - i] *= t         // fade out end
  }

  return buffer
}

function startRain(ctx: AudioContext, gain: GainNode): AudioNode[] {
  const nodes: AudioNode[] = []

  // Main rain body — pink noise through lowpass (lighter than brown, less "windy")
  const noise = ctx.createBufferSource()
  noise.buffer = createNoiseBuffer(ctx, "pink")
  noise.loop = true

  const lp = ctx.createBiquadFilter()
  lp.type = "lowpass"
  lp.frequency.value = 1200
  lp.Q.value = 0.5

  // Gentle filter sweep for natural variation
  const lfo = ctx.createOscillator()
  lfo.frequency.value = 0.15
  const lfoGain = ctx.createGain()
  lfoGain.gain.value = 150
  lfo.connect(lfoGain)
  lfoGain.connect(lp.frequency)

  // "Pitter-patter" drops — white noise in 2-6 kHz range (impact zone)
  const dropNoise = ctx.createBufferSource()
  dropNoise.buffer = createNoiseBuffer(ctx, "white")
  dropNoise.loop = true

  const dropBp = ctx.createBiquadFilter()
  dropBp.type = "bandpass"
  dropBp.frequency.value = 4000
  dropBp.Q.value = 0.6

  const dropGain = ctx.createGain()
  dropGain.gain.value = 0.25

  // "Splatter" — fine high-frequency detail of rain hitting surfaces
  const splatNoise = ctx.createBufferSource()
  splatNoise.buffer = createNoiseBuffer(ctx, "white")
  splatNoise.loop = true

  const splatBp = ctx.createBiquadFilter()
  splatBp.type = "bandpass"
  splatBp.frequency.value = 8000
  splatBp.Q.value = 0.3

  const splatGain = ctx.createGain()
  splatGain.gain.value = 0.06

  noise.connect(lp)
  lp.connect(gain)

  dropNoise.connect(dropBp)
  dropBp.connect(dropGain)
  dropGain.connect(gain)

  splatNoise.connect(splatBp)
  splatBp.connect(splatGain)
  splatGain.connect(gain)

  noise.start()
  dropNoise.start()
  splatNoise.start()
  lfo.start()

  nodes.push(noise, lp, lfo, lfoGain, dropNoise, dropBp, dropGain, splatNoise, splatBp, splatGain)
  return nodes
}

function startCafe(ctx: AudioContext, gain: GainNode): AudioNode[] {
  const nodes: AudioNode[] = []

  // Warm background murmur — pink noise through wide bandpass
  const noise = ctx.createBufferSource()
  noise.buffer = createNoiseBuffer(ctx, "pink")
  noise.loop = true

  const bp = ctx.createBiquadFilter()
  bp.type = "bandpass"
  bp.frequency.value = 500
  bp.Q.value = 0.5

  const murmurGain = ctx.createGain()
  murmurGain.gain.value = 0.7

  // Gentle amplitude modulation for "chatter" rhythm
  const modLfo = ctx.createOscillator()
  modLfo.frequency.value = 0.4
  const modLfoGain = ctx.createGain()
  modLfoGain.gain.value = 0.2
  modLfo.connect(modLfoGain)
  modLfoGain.connect(murmurGain.gain)

  noise.connect(bp)
  bp.connect(murmurGain)
  murmurGain.connect(gain)

  // Occasional soft clink — filtered triangle wave bursts
  const clinkOsc = ctx.createOscillator()
  clinkOsc.frequency.value = 2800
  clinkOsc.type = "triangle"

  const clinkBp = ctx.createBiquadFilter()
  clinkBp.type = "bandpass"
  clinkBp.frequency.value = 2800
  clinkBp.Q.value = 2

  const clinkGain = ctx.createGain()
  clinkGain.gain.value = 0

  const clinkLfo = ctx.createOscillator()
  clinkLfo.frequency.value = 0.2
  const clinkLfoGain = ctx.createGain()
  clinkLfoGain.gain.value = 0.03
  clinkLfo.connect(clinkLfoGain)
  clinkLfoGain.connect(clinkGain.gain)

  clinkOsc.connect(clinkBp)
  clinkBp.connect(clinkGain)
  clinkGain.connect(gain)

  noise.start()
  modLfo.start()
  clinkOsc.start()
  clinkLfo.start()

  nodes.push(noise, bp, murmurGain, modLfo, modLfoGain, clinkOsc, clinkBp, clinkGain, clinkLfo, clinkLfoGain)
  return nodes
}

function startFire(ctx: AudioContext, gain: GainNode): AudioNode[] {
  const nodes: AudioNode[] = []

  // Base roar — pink noise through tight lowpass (deep but not boomy)
  const noise = ctx.createBufferSource()
  noise.buffer = createNoiseBuffer(ctx, "pink")
  noise.loop = true

  const lp = ctx.createBiquadFilter()
  lp.type = "lowpass"
  lp.frequency.value = 350
  lp.Q.value = 0.8

  const hp = ctx.createBiquadFilter()
  hp.type = "highpass"
  hp.frequency.value = 50

  const baseGain = ctx.createGain()
  baseGain.gain.value = 0.5

  // Slow amplitude modulation for "breathing" fire
  const breathLfo = ctx.createOscillator()
  breathLfo.type = "sine"
  breathLfo.frequency.value = 0.3
  const breathLfoGain = ctx.createGain()
  breathLfoGain.gain.value = 0.15
  breathLfo.connect(breathLfoGain)
  breathLfoGain.connect(baseGain.gain)

  // Crackle layer — white noise in upper-mid range with irregular rhythm
  const crackleNoise = ctx.createBufferSource()
  crackleNoise.buffer = createNoiseBuffer(ctx, "white")
  crackleNoise.loop = true

  const crackleHp = ctx.createBiquadFilter()
  crackleHp.type = "highpass"
  crackleHp.frequency.value = 2000

  const crackleBp = ctx.createBiquadFilter()
  crackleBp.type = "bandpass"
  crackleBp.frequency.value = 4000
  crackleBp.Q.value = 1.5

  const crackleGain = ctx.createGain()
  crackleGain.gain.value = 0.12

  // Two non-harmonic LFOs for irregular crackle rhythm
  const crackleLfo1 = ctx.createOscillator()
  crackleLfo1.type = "sine"
  crackleLfo1.frequency.value = 5
  const crackleLfo2 = ctx.createOscillator()
  crackleLfo2.type = "sine"
  crackleLfo2.frequency.value = 7.3

  const crackleLfo1Gain = ctx.createGain()
  crackleLfo1Gain.gain.value = 0.08
  const crackleLfo2Gain = ctx.createGain()
  crackleLfo2Gain.gain.value = 0.06

  crackleLfo1.connect(crackleLfo1Gain)
  crackleLfo1Gain.connect(crackleGain.gain)
  crackleLfo2.connect(crackleLfo2Gain)
  crackleLfo2Gain.connect(crackleGain.gain)

  // Pop layer — short triangle-wave bursts simulating wood snapping
  const popOsc = ctx.createOscillator()
  popOsc.type = "triangle"
  popOsc.frequency.value = 120

  const popGain = ctx.createGain()
  popGain.gain.value = 0.15

  const popLfo = ctx.createOscillator()
  popLfo.type = "sine"
  popLfo.frequency.value = 0.8
  const popLfoGain = ctx.createGain()
  popLfoGain.gain.value = 0.12
  popLfo.connect(popLfoGain)
  popLfoGain.connect(popGain.gain)

  // Hiss layer — high-frequency sizzle
  const hissNoise = ctx.createBufferSource()
  hissNoise.buffer = createNoiseBuffer(ctx, "white")
  hissNoise.loop = true

  const hissBp = ctx.createBiquadFilter()
  hissBp.type = "bandpass"
  hissBp.frequency.value = 2500
  hissBp.Q.value = 0.5

  const hissGain = ctx.createGain()
  hissGain.gain.value = 0.18

  const hissLfo = ctx.createOscillator()
  hissLfo.frequency.value = 0.5
  const hissLfoGain = ctx.createGain()
  hissLfoGain.gain.value = 0.08
  hissLfo.connect(hissLfoGain)
  hissLfoGain.connect(hissGain.gain)

  // Connect base
  noise.connect(lp)
  lp.connect(hp)
  hp.connect(baseGain)
  baseGain.connect(gain)

  // Connect crackle
  crackleNoise.connect(crackleHp)
  crackleHp.connect(crackleBp)
  crackleBp.connect(crackleGain)
  crackleGain.connect(gain)

  // Connect pop
  popOsc.connect(popGain)
  popGain.connect(gain)

  // Connect hiss
  hissNoise.connect(hissBp)
  hissBp.connect(hissGain)
  hissGain.connect(gain)

  noise.start()
  breathLfo.start()
  crackleNoise.start()
  crackleLfo1.start()
  crackleLfo2.start()
  popOsc.start()
  popLfo.start()
  hissNoise.start()
  hissLfo.start()

  nodes.push(
    noise, lp, hp, baseGain, breathLfo, breathLfoGain,
    crackleNoise, crackleHp, crackleBp, crackleGain, crackleLfo1, crackleLfo1Gain, crackleLfo2, crackleLfo2Gain,
    popOsc, popGain, popLfo, popLfoGain,
    hissNoise, hissBp, hissGain, hissLfo, hissLfoGain,
  )
  return nodes
}

export function playSound(type: SoundType, volume: number): void {
  // Lofi uses HTML5 Audio stream instead of Web Audio API
  if (type === "lofi") {
    if (lofiAudio) {
      lofiAudio.volume = volume
      return
    }
    const el = new Audio(LOFI_STREAM_URL)
    el.volume = volume
    el.loop = true
    lofiAudio = el
    el.play().catch(() => {
      // Stream unreachable/blocked — clear so the next toggle retries, and
      // surface it (at most once every 30s) instead of failing silently.
      if (lofiAudio === el) lofiAudio = null
      const now = Date.now()
      if (now - lastLofiErrorAt > 30_000) {
        lastLofiErrorAt = now
        toast.error("Lofi stream unavailable", {
          description: "The live stream couldn't be reached — check your connection and toggle it again to retry.",
        })
      }
    })
    return
  }

  if (contexts[type]) {
    setVolume(type, volume)
    resumeContext(contexts[type]!.ctx)
    return
  }

  const ctx = new AudioContext()
  resumeContext(ctx)
  const gain = ctx.createGain()
  gain.gain.value = volume
  gain.connect(ctx.destination)

  let nodes: AudioNode[] = []
  if (type === "rain") nodes = startRain(ctx, gain)
  else if (type === "cafe") nodes = startCafe(ctx, gain)
  else if (type === "fire") nodes = startFire(ctx, gain)

  contexts[type] = { ctx, gain, nodes }
}

export function stopSound(type: SoundType): void {
  if (type === "lofi") {
    if (!lofiAudio) return
    lofiAudio.pause()
    lofiAudio.src = ""
    lofiAudio = null
    return
  }

  const c = contexts[type]
  if (!c) return
  // Anchor the ramp at the current value first — without a preceding
  // setValueAtTime the ramp start point is the last *scheduled* event, which
  // is undefined here and behaves inconsistently across browsers.
  c.gain.gain.setValueAtTime(c.gain.gain.value, c.ctx.currentTime)
  c.gain.gain.linearRampToValueAtTime(0, c.ctx.currentTime + 0.5)
  setTimeout(() => {
    c.nodes.forEach(n => {
      try { (n as AudioBufferSourceNode | OscillatorNode).stop?.() } catch {}
    })
    c.ctx.close()
  }, 600)
  delete contexts[type]
}

export function setVolume(type: SoundType, volume: number): void {
  if (type === "lofi") {
    if (lofiAudio) lofiAudio.volume = volume
    return
  }

  const c = contexts[type]
  if (!c) return
  c.gain.gain.linearRampToValueAtTime(volume, c.ctx.currentTime + 0.1)
}

export function stopAll(): void {
  ;(["rain", "cafe", "fire", "lofi"] as SoundType[]).forEach(stopSound)
}

// ── Alarm / Completion sounds ──────────────────────────────────────────────

export type AlarmType = "chime" | "bell" | "ding" | "gong" | "whistle"

export const ALARM_SOUNDS: { id: AlarmType; name: string; description: string }[] = [
  { id: "chime",     name: "Chime",     description: "Soft, melodic chime" },
  { id: "bell",      name: "Bell",      description: "Clear ringing bell" },
  { id: "ding",      name: "Ding",      description: "Short, crisp ding" },
  { id: "gong",      name: "Gong",      description: "Deep resonant gong" },
  { id: "whistle",   name: "Whistle",   description: "Warm tone" },
]

let alarmCtx: AudioContext | null = null

function getAlarmContext(): AudioContext {
  if (!alarmCtx || alarmCtx.state === "closed") {
    alarmCtx = new AudioContext()
  }
  return alarmCtx
}

export async function playAlarm(type: AlarmType = "chime", masterVolume = 1): Promise<void> {
  const ctx = getAlarmContext()
  if (ctx.state === "suspended") await ctx.resume()

  const masterGain = ctx.createGain()
  masterGain.gain.value = 0.5 * Math.min(1, Math.max(0, masterVolume))
  masterGain.connect(ctx.destination)

  switch (type) {
    case "chime": {
      const freqs = [523.25, 659.25]
      for (const freq of freqs) {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = "sine"
        osc.frequency.value = freq
        osc.connect(gain); gain.connect(masterGain)
        const t = ctx.currentTime
        gain.gain.setValueAtTime(0, t)
        gain.gain.linearRampToValueAtTime(0.4, t + 0.02)
        gain.gain.exponentialRampToValueAtTime(0.001, t + 1.5)
        osc.start(t); osc.stop(t + 1.5)
      }
      break
    }
    case "bell": {
      const osc = ctx.createOscillator()
      const osc2 = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = "sine"; osc.frequency.value = 440
      osc2.type = "sine"; osc2.frequency.value = 876
      osc.connect(gain); osc2.connect(gain); gain.connect(masterGain)
      const t = ctx.currentTime
      gain.gain.setValueAtTime(0.6, t)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 2)
      osc.start(t); osc.stop(t + 2)
      osc2.start(t); osc2.stop(t + 2)
      break
    }
    case "ding": {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = "sine"; osc.frequency.value = 880
      osc.connect(gain); gain.connect(masterGain)
      const t = ctx.currentTime
      gain.gain.setValueAtTime(0, t)
      gain.gain.linearRampToValueAtTime(0.5, t + 0.01)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.8)
      osc.start(t); osc.stop(t + 0.8)
      break
    }
    case "gong": {
      const freqs = [110, 165, 220]
      for (const freq of freqs) {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = "sine"; osc.frequency.value = freq
        osc.connect(gain); gain.connect(masterGain)
        const t = ctx.currentTime
        gain.gain.setValueAtTime(0.3, t)
        gain.gain.exponentialRampToValueAtTime(0.001, t + 3)
        osc.start(t); osc.stop(t + 3)
      }
      break
    }
    case "whistle": {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = "triangle"; osc.frequency.value = 660
      osc.connect(gain); gain.connect(masterGain)
      const t = ctx.currentTime
      gain.gain.setValueAtTime(0, t)
      gain.gain.linearRampToValueAtTime(0.4, t + 0.1)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 1.2)
      osc.start(t); osc.stop(t + 1.2)
      break
    }
  }
}

// ── Breathing phase cues ────────────────────────────────────────────────────
// Soft, distinct tone per phase so the exercise can be followed with eyes
// closed — a light lift for "in", a steady mid for hold, a lower settle for
// "out". "idle" is a no-op (no cue until a real phase starts).

export async function playBreathCue(phase: "inhale" | "hold" | "exhale" | "idle"): Promise<void> {
  if (phase === "idle") return
  const ctx = getAlarmContext()
  if (ctx.state === "suspended") await ctx.resume()

  const masterGain = ctx.createGain()
  masterGain.gain.value = 0.25
  masterGain.connect(ctx.destination)

  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = "sine"
  osc.frequency.value = phase === "inhale" ? 523.25 : phase === "hold" ? 440 : 349.23
  osc.connect(gain); gain.connect(masterGain)

  const t = ctx.currentTime
  const dur = phase === "hold" ? 0.4 : 0.6
  gain.gain.setValueAtTime(0, t)
  gain.gain.linearRampToValueAtTime(0.5, t + 0.03)
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur)
  osc.start(t); osc.stop(t + dur)
}
