"use client"

// Sound mixer entry points: procedural Web Audio ambience (rain/cafe/fire),
// the lofi stream, and dispatch to the YouTube player.

import { toast } from "sonner"
import { createAudioContext, resumeContext } from "./context"
import { startCafe, startFire, startRain } from "./generators"
import { SAMPLE_TRIM, createSoftClipper, loadSample, type SampleType } from "./samples"
import { playYouTube, setYouTubeVolume, stopYouTube } from "./youtube-player"

type SoundType = "rain" | "cafe" | "fire" | "lofi" | "youtube"

interface AudioNodes {
  ctx: AudioContext
  gain: GainNode
  nodes: AudioNode[]
  /** True while a stopSound fade-out is pending; the entry stays registered so a quick re-toggle reuses it. */
  stopping?: boolean
  /** Pending teardown timer from stopSound; cancelled if the sound is re-enabled mid-fade. */
  teardown?: ReturnType<typeof setTimeout>
}

const contexts: Partial<Record<SoundType, AudioNodes>> = {}
let lofiAudio: HTMLAudioElement | null = null

// Live chill stream behind the Lofi tile. Cross-origin and inherently
// offline-unavailable — failures are surfaced (rate-limited) in playSound
// rather than swallowed. Was live.lofiradio.ru/mp3_128 until that host's TLS
// certificate lapsed unrenewed (2026-09-30). The first replacement, SomaFM's
// Groove Salad, looked fine to curl but 403s real browser requests (hotlink
// protection on Origin/Referer) — so probe replacements from a page context,
// not curl. Radio Paradise's Mellow mix played but isn't lofi (eclectic
// adult-alt, vocals everywhere) — swapped out when flagged as "sounds like
// songs". Now "Lofi 24/7" (fastcast4u proxy, MP3): verified over HTTPS with
// browser-like Origin/Referer headers, streaming actual lofi beats
// (StreamTitle: YODAKA — Sunday Town).
const LOFI_STREAM_URL = "https://usa9.fastcast4u.com/proxy/jamz?mp=/1"
let lastLofiErrorAt = 0

// Reports a failed stream (at most once every 30s) and drops the element so
// the next toggle retries. Shared by the initial play() rejection and the
// element's error event — a stream that dies mid-playback only fires the
// latter, which previously went silent until the next toggle.
function failLofi(el: HTMLAudioElement): void {
  // stopSound's teardown (removeAttribute + load()) also fires error for the
  // now-sourceless element — only the active one may report.
  if (lofiAudio !== el) return
  lofiAudio = null
  const now = Date.now()
  if (now - lastLofiErrorAt > 30_000) {
    lastLofiErrorAt = now
    toast.error("Lofi stream unavailable", {
      description: "The live stream couldn't be reached — check your connection and toggle it again to retry.",
    })
  }
}

// One-shot: the next pointer/key press retries a lofi start the autoplay
// policy refused. Stands down if the element was stopped or replaced.
function resumeLofiOnGesture(el: HTMLAudioElement): void {
  const events = ["pointerdown", "keydown"] as const
  const resume = () => {
    events.forEach(e => window.removeEventListener(e, resume, true))
    if (lofiAudio !== el) return
    el.play().catch(() => failLofi(el))
  }
  events.forEach(e => window.addEventListener(e, resume, true))
}

export function playSound(type: SoundType, volume: number): void {
  // YouTube plays through its own hidden iframe player
  if (type === "youtube") {
    playYouTube(volume)
    return
  }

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
    el.addEventListener("error", () => failLofi(el))
    el.play().catch((err: unknown) => {
      // Autoplay policy (e.g. lofi enabled from a previous visit, played on
      // page load before any click) is not a dead stream — start on the
      // first user gesture instead of toasting "unavailable".
      if (err instanceof DOMException && err.name === "NotAllowedError") resumeLofiOnGesture(el)
      else failLofi(el)
    })
    return
  }

  const existing = contexts[type]
  if (existing) {
    // A context ramping out from a recent stopSound is still alive — cancel
    // its teardown and fade it back in instead of stacking a second
    // AudioContext + noise graph on top of it.
    if (existing.teardown) {
      clearTimeout(existing.teardown)
      existing.teardown = undefined
    }
    existing.stopping = false
    // Cancel the pending fade-to-0 from the timeline — its linearRamp(0)
    // event would otherwise still fire after the fade-back-in ramp below.
    existing.gain.gain.cancelScheduledValues(0)
    existing.gain.gain.setValueAtTime(existing.gain.gain.value, existing.ctx.currentTime)
    setVolume(type, volume)
    resumeContext(existing.ctx)
    return
  }

  const ctx = createAudioContext()
  if (!ctx) return
  resumeContext(ctx)
  const gain = ctx.createGain()
  gain.gain.value = volume
  gain.connect(ctx.destination)

  // Registered before the sample loads, so stop/volume work during the load.
  const entry: AudioNodes = { ctx, gain, nodes: [] }
  contexts[type] = entry
  // Stopped (torn down) or replaced while loading — nothing to start.
  const stale = () => contexts[type] !== entry || ctx.state === "closed"

  // The recorded loop when it loads; the synthesized generator if the file
  // is missing or won't decode, so the toggle never goes silent.
  loadSample(ctx, type)
    .then((buffer) => {
      if (stale()) return
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.loop = true
      // source → level trim → soft clipper → the sound's volume gain
      const trim = ctx.createGain()
      trim.gain.value = SAMPLE_TRIM[type]
      const clipper = createSoftClipper(ctx)
      source.connect(trim)
      trim.connect(clipper)
      clipper.connect(gain)
      source.start()
      entry.nodes.push(source, trim, clipper)
    })
    .catch((err) => {
      if (stale()) return
      console.warn(`[audio] ${type} sample unavailable, using the synthesized sound:`, err)
      entry.nodes.push(...SYNTHS[type](ctx, gain))
    })
}

const SYNTHS: Record<SampleType, (ctx: AudioContext, gain: GainNode) => AudioNode[]> = {
  rain: startRain,
  cafe: startCafe,
  fire: startFire,
}

export function stopSound(type: SoundType): void {
  if (type === "youtube") {
    stopYouTube()
    return
  }

  if (type === "lofi") {
    if (!lofiAudio) return
    lofiAudio.pause()
    // Assigning src = "" resolves against the document base and can make
    // browsers fetch the page itself as media — remove the attribute instead.
    lofiAudio.removeAttribute("src")
    lofiAudio.load()
    lofiAudio = null
    return
  }

  const c = contexts[type]
  if (!c || c.stopping) return
  // Anchor the ramp at the current value first — without a preceding
  // setValueAtTime the ramp start point is the last *scheduled* event, which
  // is undefined here and behaves inconsistently across browsers.
  c.gain.gain.setValueAtTime(c.gain.gain.value, c.ctx.currentTime)
  c.gain.gain.linearRampToValueAtTime(0, c.ctx.currentTime + 0.5)
  c.stopping = true
  // Keep the entry registered during the 500ms fade: deleting it immediately
  // let a quick off→on toggle create a second overlapping AudioContext.
  c.teardown = setTimeout(() => {
    c.nodes.forEach(n => {
      try { (n as AudioBufferSourceNode | OscillatorNode).stop?.() } catch {}
    })
    c.ctx.close().catch(() => {})
    delete contexts[type]
  }, 600)
}

export function setVolume(type: SoundType, volume: number): void {
  if (type === "youtube") {
    setYouTubeVolume(volume)
    return
  }

  if (type === "lofi") {
    if (lofiAudio) lofiAudio.volume = volume
    return
  }

  const c = contexts[type]
  if (!c) return
  // Anchor at the current value first — same scheduled-event caveat as stopSound
  c.gain.gain.setValueAtTime(c.gain.gain.value, c.ctx.currentTime)
  c.gain.gain.linearRampToValueAtTime(volume, c.ctx.currentTime + 0.1)
}

export function stopAll(): void {
  ;(["rain", "cafe", "fire", "lofi", "youtube"] as SoundType[]).forEach(stopSound)
}
