"use client"

// Web Audio API ambient sound generators

type SoundType = "rain" | "cafe" | "fire" | "lofi"

interface AudioNodes {
  ctx: AudioContext
  gain: GainNode
  nodes: AudioNode[]
}

const contexts: Partial<Record<SoundType, AudioNodes>> = {}

function createNoiseBuffer(ctx: AudioContext, type: "white" | "pink" | "brown"): AudioBuffer {
  const bufferSize = 2 * ctx.sampleRate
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
    // Brown noise
    let lastOut = 0
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1
      data[i] = (lastOut + 0.02 * white) / 1.02
      lastOut = data[i]
      data[i] *= 3.5
    }
  }
  return buffer
}

function startRain(ctx: AudioContext, gain: GainNode): AudioNode[] {
  const nodes: AudioNode[] = []

  // Heavy rain - brown noise through lowpass
  const noise = ctx.createBufferSource()
  noise.buffer = createNoiseBuffer(ctx, "brown")
  noise.loop = true

  const lp = ctx.createBiquadFilter()
  lp.type = "lowpass"
  lp.frequency.value = 400
  lp.Q.value = 0.5

  // Gentle modulation
  const lfo = ctx.createOscillator()
  lfo.frequency.value = 0.3
  const lfoGain = ctx.createGain()
  lfoGain.gain.value = 100
  lfo.connect(lfoGain)
  lfoGain.connect(lp.frequency)

  noise.connect(lp)
  lp.connect(gain)

  noise.start()
  lfo.start()

  nodes.push(noise, lp, lfo, lfoGain)
  return nodes
}

function startCafe(ctx: AudioContext, gain: GainNode): AudioNode[] {
  const nodes: AudioNode[] = []

  // Background chatter - pink noise + multiple tones
  const noise = ctx.createBufferSource()
  noise.buffer = createNoiseBuffer(ctx, "pink")
  noise.loop = true

  const bp = ctx.createBiquadFilter()
  bp.type = "bandpass"
  bp.frequency.value = 800
  bp.Q.value = 0.3

  // Clinking sounds - sparse impulses
  const clinkOsc = ctx.createOscillator()
  clinkOsc.frequency.value = 2000
  clinkOsc.type = "triangle"

  const clinkGain = ctx.createGain()
  clinkGain.gain.value = 0

  const clinkLfo = ctx.createOscillator()
  clinkLfo.frequency.value = 0.5
  const clinkLfoGain = ctx.createGain()
  clinkLfoGain.gain.value = 0.05
  clinkLfo.connect(clinkLfoGain)
  clinkLfoGain.connect(clinkGain.gain)

  noise.connect(bp)
  bp.connect(gain)

  clinkOsc.connect(clinkGain)
  clinkGain.connect(gain)

  noise.start()
  clinkOsc.start()
  clinkLfo.start()

  nodes.push(noise, bp, clinkOsc, clinkGain, clinkLfo, clinkLfoGain)
  return nodes
}

function startFire(ctx: AudioContext, gain: GainNode): AudioNode[] {
  const nodes: AudioNode[] = []

  // Base crackle - brown noise
  const noise = ctx.createBufferSource()
  noise.buffer = createNoiseBuffer(ctx, "brown")
  noise.loop = true

  const lp = ctx.createBiquadFilter()
  lp.type = "lowpass"
  lp.frequency.value = 600
  lp.Q.value = 1

  const hp = ctx.createBiquadFilter()
  hp.type = "highpass"
  hp.frequency.value = 80

  // Random crackle amplitude modulation
  const crackleGain = ctx.createGain()
  crackleGain.gain.value = 0.8

  const crackleLfo = ctx.createOscillator()
  crackleLfo.type = "sawtooth"
  crackleLfo.frequency.value = 2
  const crackleLfoGain = ctx.createGain()
  crackleLfoGain.gain.value = 0.3
  crackleLfo.connect(crackleLfoGain)
  crackleLfoGain.connect(crackleGain.gain)

  noise.connect(lp)
  lp.connect(hp)
  hp.connect(crackleGain)
  crackleGain.connect(gain)

  noise.start()
  crackleLfo.start()

  nodes.push(noise, lp, hp, crackleGain, crackleLfo, crackleLfoGain)
  return nodes
}

function startLofi(ctx: AudioContext, gain: GainNode): AudioNode[] {
  const nodes: AudioNode[] = []

  // Warm brown noise base
  const noise = ctx.createBufferSource()
  noise.buffer = createNoiseBuffer(ctx, "brown")
  noise.loop = true

  // Low-pass for warm, muffled quality
  const lp = ctx.createBiquadFilter()
  lp.type = "lowpass"
  lp.frequency.value = 1200
  lp.Q.value = 0.5

  // Subtle high-shelf cut to reduce harshness
  const shelf = ctx.createBiquadFilter()
  shelf.type = "highshelf"
  shelf.frequency.value = 3000
  shelf.gain.value = -6

  // Slow LFO on filter for movement
  const lfo = ctx.createOscillator()
  lfo.type = "sine"
  lfo.frequency.value = 0.1
  const lfoGain = ctx.createGain()
  lfoGain.gain.value = 200
  lfo.connect(lfoGain)
  lfoGain.connect(lp.frequency)

  // Crackle for vinyl feel
  const crackleGain = ctx.createGain()
  crackleGain.gain.value = 0.05

  const crackleLfo = ctx.createOscillator()
  crackleLfo.type = "sawtooth"
  crackleLfo.frequency.value = 3
  const crackleLfoGain = ctx.createGain()
  crackleLfoGain.gain.value = 0.03
  crackleLfo.connect(crackleLfoGain)
  crackleLfoGain.connect(crackleGain.gain)

  noise.connect(lp)
  lp.connect(shelf)
  shelf.connect(crackleGain)
  crackleGain.connect(gain)

  noise.start()
  lfo.start()
  crackleLfo.start()

  nodes.push(noise, lp, shelf, lfo, lfoGain, crackleGain, crackleLfo, crackleLfoGain)
  return nodes
}

export function playSound(type: SoundType, volume: number): void {
  if (contexts[type]) {
    setVolume(type, volume)
    return
  }

  const ctx = new AudioContext()
  const gain = ctx.createGain()
  gain.gain.value = volume
  gain.connect(ctx.destination)

  let nodes: AudioNode[] = []
  if (type === "rain") nodes = startRain(ctx, gain)
  else if (type === "cafe") nodes = startCafe(ctx, gain)
  else if (type === "fire") nodes = startFire(ctx, gain)
  else if (type === "lofi") nodes = startLofi(ctx, gain)

  contexts[type] = { ctx, gain, nodes }
}

export function stopSound(type: SoundType): void {
  const c = contexts[type]
  if (!c) return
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
  const c = contexts[type]
  if (!c) return
  c.gain.gain.linearRampToValueAtTime(volume, c.ctx.currentTime + 0.1)
}

export function stopAll(): void {
  (["rain", "cafe", "fire", "lofi"] as SoundType[]).forEach(stopSound)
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

export async function playAlarm(type: AlarmType = "chime"): Promise<void> {
  const ctx = new AudioContext()
  if (ctx.state === "suspended") await ctx.resume()

  const masterGain = ctx.createGain()
  masterGain.gain.value = 0.5
  masterGain.connect(ctx.destination)

  switch (type) {
    case "chime": {
      // Two-note ascending chime (sine + harmonics)
      const freqs = [523.25, 659.25] // C5, E5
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
      // Metallic bell — sine + inharmonic partial
      const osc = ctx.createOscillator()
      const osc2 = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = "sine"; osc.frequency.value = 440
      osc2.type = "sine"; osc2.frequency.value = 876 // inharmonic partial
      osc.connect(gain); osc2.connect(gain); gain.connect(masterGain)
      const t = ctx.currentTime
      gain.gain.setValueAtTime(0.6, t)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 2)
      osc.start(t); osc.stop(t + 2)
      osc2.start(t); osc2.stop(t + 2)
      break
    }
    case "ding": {
      // Single clean ding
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
      // Deep gong — multiple low frequencies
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
      // Warm triangle-wave whistle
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

  // Close after sound finishes
  setTimeout(() => ctx.close(), 4000)
}
