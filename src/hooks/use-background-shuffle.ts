import { useEffect } from "react"
import { SHUFFLE_ID } from "@/lib/backgrounds"
import { drawBackground, replaceRemovedPick } from "@/lib/background-shuffle"
import { subscribeUploads } from "@/lib/media-blob-store"
import type { Settings } from "@/lib/store"
import type { TimerMode } from "@/lib/timer-persistence"

/** While "Shuffle" is the chosen background, draws a new one each time the timer changes mode. */
export function useBackgroundShuffle(mode: TimerMode, settings: Settings | undefined) {
  const source = settings?.backgroundId === SHUFFLE_ID ? settings.shuffleSource : null

  useEffect(() => {
    if (source) drawBackground(source)
  }, [source, mode])

  useEffect(() => {
    if (!source) return
    return subscribeUploads(() => { replaceRemovedPick(source) })
  }, [source])
}
