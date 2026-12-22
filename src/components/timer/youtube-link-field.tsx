"use client"

import { useState } from "react"
import { toast } from "sonner"
import { useSettings } from "@/hooks/use-settings"
import { cueYouTubeUrl, playSavedYouTube, stopSound, setYouTubeUrl } from "@/lib/audio"
import { parseYouTubeUrl } from "@/lib/youtube"
import { Button } from "@/components/ui/button"

// The YouTube row's link field. Saved into settings; a save while the sound
// is playing swaps the track immediately via playYouTubeUrl — that marks the
// content as chosen outside the settings flow, so the ambient-sound effect's
// re-runs (volume drags, other toggles) keep playing the new link instead of
// yanking playback back to the previously saved one. The effect stays as the
// reconciler for storage-driven changes like a reload or another tab.
/**
 * Saves a pasted YouTube link as the main link and plays it (switching the music on if it was off).
 * Returns false — with a toast — when the text isn't a usable YouTube link. Shared by the link field
 * and the search dialog, whose single box accepts either a search or a link.
 */
export function useSaveYouTubeLink(muted: boolean) {
  const s = useSettings()
  return (raw: string): boolean => {
    const trimmed = raw.trim()
    if (!parseYouTubeUrl(trimmed)) {
      toast.error("That doesn't look like a YouTube link", {
        description: "Paste a youtube.com/watch, youtu.be, or playlist link starting with https://",
      })
      return false
    }
    // Mirror first so the player sees the new link this tick, then persist.
    setYouTubeUrl(trimmed)
    s.setYouTubeUrl(trimmed)
    // Pasting a link is an explicit "play this": switch the music on if it was off.
    if (!s.youtubeEnabled) s.toggleSound("youtube")
    if (muted) cueYouTubeUrl(trimmed)
    else playSavedYouTube(s.youtubeVolume / 100 * (s.masterVolume / 100))
    toast.success("YouTube link saved")
    return true
  }
}

export function YouTubeLinkField({ muted, onSaved }: { muted: boolean; onSaved?: () => void }) {
  const s = useSettings()
  const saveLink = useSaveYouTubeLink(muted)
  const [value, setValue] = useState(s.youtubeUrl ?? "")
  // Follow external changes (other tab, factory reset) — adjusted during
  // render rather than in an effect (React's recommended replacement, and the
  // react-hooks lint rule rejects the effect form).
  const [prevUrl, setPrevUrl] = useState(s.youtubeUrl ?? "")
  if (prevUrl !== s.youtubeUrl) {
    setPrevUrl(s.youtubeUrl)
    setValue(s.youtubeUrl ?? "")
  }

  const save = () => {
    const trimmed = value.trim()
    if (!trimmed) {
      if (!s.youtubeUrl) {
        toast.error("Please enter a YouTube link")
        return
      }
      setYouTubeUrl("")
      s.setYouTubeUrl("")
      if (s.youtubeEnabled) s.toggleSound("youtube")
      stopSound("youtube")
      toast.success("YouTube link removed")
      return
    }
    if (saveLink(trimmed)) onSaved?.()
  }

  return (
    <form
      className="flex gap-2"
      onSubmit={e => {
        e.preventDefault()
        save()
      }}
    >
      <input
        // type="text" + inputMode — a native type="url" lets the browser's
        // constraint validation intercept the submit before our own
        // validation runs (Safari blocks it with no visible feedback at all)
        type="text"
        inputMode="url"
        value={value}
        onChange={e => setValue(e.target.value)}
        placeholder="https://youtube.com/watch?v=..."
        aria-label="YouTube link"
        className="flex-1 px-3 py-1.5 rounded-lg border border-border/50 bg-transparent text-xs focus:outline-none focus:border-foreground/20"
      />
      <Button type="submit" size="sm" variant="outline" className="text-xs h-8">Save</Button>
    </form>
  )
}

