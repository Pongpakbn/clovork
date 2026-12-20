// The slot in the bottom bar where the "Bottom bar" player skin lives. ControlDock owns the element and
// NowPlayingCard portals the player into it, so the player (which owns the polling and the handlers)
// stays in one place while appearing inside the bar's layout.
import { useSyncExternalStore } from "react"

let slot: HTMLElement | null = null
const listeners = new Set<() => void>()

export function setDockSlot(el: HTMLElement | null): void {
  if (slot === el) return
  slot = el
  listeners.forEach(l => l())
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useDockSlot(): HTMLElement | null {
  return useSyncExternalStore(subscribe, () => slot, () => null)
}
