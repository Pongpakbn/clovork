// Dedicated-worker timer for the session deadline (see background-deadline.ts).
// Message in: a delay in ms. Message out: "due" once it elapses.
let timer: ReturnType<typeof setTimeout> | undefined

self.onmessage = (e: MessageEvent<number>) => {
  clearTimeout(timer)
  timer = setTimeout(() => self.postMessage("due"), Math.max(0, e.data))
}
