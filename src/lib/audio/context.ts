// Shared AudioContext helpers for the ambient generators and the alarm.
import { toast } from "sonner"

// Browsers cap concurrent AudioContexts and can refuse creation entirely
// (permissions, resource limits) — surface it rate-limited instead of letting
// the throw escape into the caller's render tree.
let lastCtxErrorAt = 0
export function createAudioContext(): AudioContext | null {
  try {
    return new AudioContext()
  } catch (e) {
    const now = Date.now()
    if (now - lastCtxErrorAt > 30_000) {
      lastCtxErrorAt = now
      toast.error("Audio unavailable", {
        description: "The browser couldn't create an audio context — check site permissions or reload the page.",
      })
    }
    console.warn("[audio] AudioContext creation failed:", e)
    return null
  }
}

// The autoplay policy can leave an AudioContext suspended until a user
// gesture happens; retrying the resume on every playSound call lets a later
// gesture revive a context that was created too early.
export function resumeContext(ctx: AudioContext): void {
  if (ctx.state === "suspended") {
    ctx.resume().catch(() => {})
  }
}
