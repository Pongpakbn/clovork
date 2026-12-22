"use client"

// ── Silent media-session anchor ─────────────────────────────────────────────
// The YouTube sound plays inside a cross-origin iframe, and browsers route
// hardware media keys (and the OS now-playing surface) to the frame that owns
// a playing media element — the embed, not this page. The embed knows nothing
// about the app's radio mixes, so its own next/previous can't drive them.
//
// Looping a silent clip in the top frame gives this page a player of its own;
// with one in both frames the browser prefers the top-most, so the handlers
// and metadata set in use-media-session are the ones that get used.
//
// The clip is generated in memory (no asset, works offline) and holds real —
// if silent — samples at full element volume: a muted or zero-volume element
// doesn't count as a player.

const SAMPLE_RATE = 8000
const SECONDS = 10

function silentWavUrl(): string {
  const samples = SAMPLE_RATE * SECONDS
  const buffer = new ArrayBuffer(44 + samples)
  const view = new DataView(buffer)
  const ascii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i))
  }
  ascii(0, "RIFF")
  view.setUint32(4, 36 + samples, true)
  ascii(8, "WAVE")
  ascii(12, "fmt ")
  view.setUint32(16, 16, true) // fmt chunk size
  view.setUint16(20, 1, true) // PCM
  view.setUint16(22, 1, true) // mono
  view.setUint32(24, SAMPLE_RATE, true)
  view.setUint32(28, SAMPLE_RATE, true) // byte rate (1 byte per sample)
  view.setUint16(32, 1, true) // block align
  view.setUint16(34, 8, true) // bits per sample
  ascii(36, "data")
  view.setUint32(40, samples, true)
  // 8-bit PCM is unsigned: 128 is the zero line.
  new Uint8Array(buffer, 44).fill(128)
  return URL.createObjectURL(new Blob([buffer], { type: "audio/wav" }))
}

let anchor: HTMLAudioElement | null = null
let anchorUrl: string | null = null
let retryArmed = false

function removeRetry(): void {
  if (!retryArmed) return
  retryArmed = false
  window.removeEventListener("pointerdown", retry, true)
  window.removeEventListener("keydown", retry, true)
}

function retry(): void {
  removeRetry()
  tryPlay()
}

// Autoplay policy: a sound left enabled from a previous visit starts without
// a user gesture, and play() rejects — try again on the next press.
function tryPlay(): void {
  const el = anchor
  if (!el) return
  el.play().catch(() => {
    if (anchor !== el || retryArmed) return
    retryArmed = true
    window.addEventListener("pointerdown", retry, true)
    window.addEventListener("keydown", retry, true)
  })
}

export function startSilentAnchor(): void {
  if (anchor || typeof window === "undefined") return
  try {
    anchorUrl = silentWavUrl()
    const el = new Audio(anchorUrl)
    el.loop = true
    anchor = el
    tryPlay()
  } catch {
    stopSilentAnchor()
  }
}

export function stopSilentAnchor(): void {
  removeRetry()
  if (anchor) {
    anchor.pause()
    anchor.removeAttribute("src")
    anchor.load()
    anchor = null
  }
  if (anchorUrl) {
    URL.revokeObjectURL(anchorUrl)
    anchorUrl = null
  }
}
