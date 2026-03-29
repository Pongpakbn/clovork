"use client"

// Web Audio API ambient sound generators

type SoundType = "rain" | "cafe" | "fire"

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
  (["rain", "cafe", "fire"] as SoundType[]).forEach(stopSound)
}
