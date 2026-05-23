"use client"

// Web Audio API ambient sound generators

type SoundType = "rain" | "cafe" | "fire" | "lofi"

interface AudioNodes {
  ctx: AudioContext
  gain: GainNode
  nodes: AudioNode[]
}

const contexts: Partial<Record<SoundType, AudioNodes>> = {}
let lofiAudio: HTMLAudioElement | null = null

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

  // Main rain — brown noise through lowpass with gentle modulation
  const noise = ctx.createBufferSource()
  noise.buffer = createNoiseBuffer(ctx, "brown")
  noise.loop = true

  const lp = ctx.createBiquadFilter()
  lp.type = "lowpass"
  lp.frequency.value = 800
  lp.Q.value = 0.7

  // Slow filter sweep for natural variation
  const lfo = ctx.createOscillator()
  lfo.frequency.value = 0.15
  const lfoGain = ctx.createGain()
  lfoGain.gain.value = 200
  lfo.connect(lfoGain)
  lfoGain.connect(lp.frequency)

  // Subtle high-frequency "drops" layer
  const hiNoise = ctx.createBufferSource()
  hiNoise.buffer = createNoiseBuffer(ctx, "white")
  hiNoise.loop = true

  const hiBp = ctx.createBiquadFilter()
  hiBp.type = "bandpass"
  hiBp.frequency.value = 3000
  hiBp.Q.value = 0.5

  const hiGain = ctx.createGain()
  hiGain.gain.value = 0.08

  noise.connect(lp)
  lp.connect(gain)

  hiNoise.connect(hiBp)
  hiBp.connect(hiGain)
  hiGain.connect(gain)

  noise.start()
  hiNoise.start()
  lfo.start()

  nodes.push(noise, lp, lfo, lfoGain, hiNoise, hiBp, hiGain)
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

  // Base roar — brown noise
  const noise = ctx.createBufferSource()
  noise.buffer = createNoiseBuffer(ctx, "brown")
  noise.loop = true

  const lp = ctx.createBiquadFilter()
  lp.type = "lowpass"
  lp.frequency.value = 500
  lp.Q.value = 0.8

  const hp = ctx.createBiquadFilter()
  hp.type = "highpass"
  hp.frequency.value = 60

  // Smooth amplitude modulation for crackle (use sine instead of sawtooth)
  const crackleGain = ctx.createGain()
  crackleGain.gain.value = 0.6

  const crackleLfo = ctx.createOscillator()
  crackleLfo.type = "sine"
  crackleLfo.frequency.value = 3
  const crackleLfoGain = ctx.createGain()
  crackleLfoGain.gain.value = 0.25
  crackleLfo.connect(crackleLfoGain)
  crackleLfoGain.connect(crackleGain.gain)

  // Hiss layer — high-frequency component
  const hiNoise = ctx.createBufferSource()
  hiNoise.buffer = createNoiseBuffer(ctx, "pink")
  hiNoise.loop = true

  const hiBp = ctx.createBiquadFilter()
  hiBp.type = "bandpass"
  hiBp.frequency.value = 1500
  hiBp.Q.value = 0.4

  const hiGain = ctx.createGain()
  hiGain.gain.value = 0.15

  // Slow random hiss variation
  const hissLfo = ctx.createOscillator()
  hissLfo.frequency.value = 0.5
  const hissLfoGain = ctx.createGain()
  hissLfoGain.gain.value = 0.1
  hissLfo.connect(hissLfoGain)
  hissLfoGain.connect(hiGain.gain)

  noise.connect(lp)
  lp.connect(hp)
  hp.connect(crackleGain)
  crackleGain.connect(gain)

  hiNoise.connect(hiBp)
  hiBp.connect(hiGain)
  hiGain.connect(gain)

  noise.start()
  crackleLfo.start()
  hiNoise.start()
  hissLfo.start()

  nodes.push(noise, lp, hp, crackleGain, crackleLfo, crackleLfoGain, hiNoise, hiBp, hiGain, hissLfo, hissLfoGain)
  return nodes
}

function startLofi(_ctx: AudioContext, _gain: GainNode): AudioNode[] {
  return []
}

export function playSound(type: SoundType, volume: number): void {
  // Lofi uses HTML5 Audio stream instead of Web Audio API
  if (type === "lofi") {
    if (lofiAudio) {
      lofiAudio.volume = volume
      return
    }
    lofiAudio = new Audio("https://live.lofiradio.ru/mp3_128")
    lofiAudio.volume = volume
    lofiAudio.loop = true
    lofiAudio.play().catch(() => {})
    return
  }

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

export async function playAlarm(type: AlarmType = "chime"): Promise<void> {
  const ctx = getAlarmContext()
  if (ctx.state === "suspended") await ctx.resume()

  const masterGain = ctx.createGain()
  masterGain.gain.value = 0.5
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
