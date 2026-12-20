// Open/closed state of the YouTube search dialog, shared so any part of the UI (the Music button in
// the bottom bar, the mixer's link field, the now-playing card's search button) can open the single
// dialog that NowPlayingCard keeps mounted.
import { useSyncExternalStore } from "react"

let isOpen = false
const listeners = new Set<() => void>()

export function setYouTubeSearchOpen(open: boolean): void {
  if (isOpen === open) return
  isOpen = open
  listeners.forEach(l => l())
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useYouTubeSearchOpen(): boolean {
  return useSyncExternalStore(subscribe, () => isOpen, () => false)
}
