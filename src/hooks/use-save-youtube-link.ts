"use client"

import { toast } from "sonner"
import { useSettings } from "@/hooks/use-settings"
import { cueYouTubeUrl, playSavedYouTube, setYouTubeUrl } from "@/lib/audio"

/** Saves a valid YouTube link as the main link and plays it (switching the music on if it was off). */
export function useSaveYouTubeLink(muted: boolean) {
  const s = useSettings()
  return (url: string) => {
    // Mirror first so the player sees the new link this tick, then persist.
    setYouTubeUrl(url)
    s.setYouTubeUrl(url)
    // Pasting a link is an explicit "play this": switch the music on if it was off.
    if (!s.youtubeEnabled) s.toggleSound("youtube")
    if (muted) cueYouTubeUrl(url)
    else playSavedYouTube(s.youtubeVolume / 100 * (s.masterVolume / 100))
    toast.success("YouTube link saved")
  }
}
