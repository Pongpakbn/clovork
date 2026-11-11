// Alarm / completion sounds and breathing cues.
import { createAudioContext } from "./context"

export type AlarmType = "chime" | "bell" | "ding" | "gong" | "whistle"

export const ALARM_SOUNDS: { id: AlarmType; name: string; description: string }[] = [
  { id: "chime",     name: "Chime",     description: "Soft, melodic chime" },
  { id: "bell",      name: "Bell",      description: "Clear ringing bell" },
  { id: "ding",      name: "Ding",      description: "Short, crisp ding" },
  { id: "gong",      name: "Gong",      description: "Deep resonant gong" },
  { id: "whistle",   name: "Whistle",   description: "Warm tone" },
]

let alarmCtx: AudioContext | null = null

function getAlarmContext(): AudioContext | null {
  if (!alarmCtx || alarmCtx.state === "closed") {
    alarmCtx = createAudioContext()
  }
  return alarmCtx
}

/**
 * Disconnect a sound's master gain once its longest oscillator ends. A
 * destination-connected GainNode is held by the audio graph and would
 * otherwise leak one per alarm/breath-cue invocation. Safe to attach to every
 * oscillator of a sound — disconnect is idempotent.
 */
function releaseOnEnded(masterGain: GainNode, osc: OscillatorNode): void {
  osc.onended = () => masterGain.disconnect()
}

export async function playAlarm(type: AlarmType = "chime", masterVolume = 1): Promise<void> {
  const ctx = getAlarmContext()
  if (!ctx) return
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
        releaseOnEnded(masterGain, osc)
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
      releaseOnEnded(masterGain, osc2)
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
      releaseOnEnded(masterGain, osc)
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
        releaseOnEnded(masterGain, osc)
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
      releaseOnEnded(masterGain, osc)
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
  if (!ctx) return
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
  releaseOnEnded(masterGain, osc)
}
