import { useEffect, useState } from "react"

// Viewport gate for desktop-only UI — matches the lg breakpoint at 1024 so JS stops polling (and the
// component unmounts) on the device classes where CSS used to hide it. Initialised false so
// SSR/hydration render the same thing.
export function useMinWidth(px: number): boolean {
  const [wide, setWide] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia(`(min-width: ${px}px)`)
    const update = () => setWide(mq.matches)
    update()
    mq.addEventListener("change", update)
    return () => mq.removeEventListener("change", update)
  }, [px])
  return wide
}
