/**
 * Fire `onDue` after `delayMs`, even in a hidden tab. Chrome throttles chained
 * page timers in background tabs to about once a minute, so the timer's
 * setTimeout chain alone could ring the end-of-session alarm up to a minute
 * late. Timers inside a dedicated worker aren't throttled that way.
 *
 * Best effort: where workers are unavailable (tests, old browsers) or fail to
 * start, this does nothing and the page timers remain the only clock.
 * Returns a cancel function.
 */
export function scheduleBackgroundDeadline(delayMs: number, onDue: () => void): () => void {
  if (typeof Worker === "undefined") return () => {}
  let worker: Worker
  try {
    worker = new Worker(new URL("./deadline-worker.ts", import.meta.url), { type: "module" })
  } catch {
    return () => {}
  }
  worker.onmessage = () => onDue()
  worker.onerror = () => worker.terminate()
  worker.postMessage(delayMs)
  return () => worker.terminate()
}
