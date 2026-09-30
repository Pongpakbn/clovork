"use client"

import { useState } from "react"
import { toast } from "sonner"
import { ChevronDown, ChevronUp, Plus, X } from "lucide-react"
import { useSettings, type SoundKey } from "@/hooks/use-settings"
import { playSound, playYouTubeUrl, stopSound, setVolume as setWebVolume, setYouTubeUrl } from "@/lib/audio"
import { parseYouTubeUrl, youTubeRefKey } from "@/lib/youtube"
import { Slider } from "@/components/ui/slider"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

const SOUNDS: SoundKey[] = ["rain", "cafe", "fire", "lofi", "youtube"]

// Compact row label for a queued link — strip the scheme so "youtu.be/…"
// fits the narrow drawer column.
const shortUrl = (u: string) => {
  const bare = u.replace(/^https?:\/\/(www\.)?/i, "")
  return bare.length > 42 ? `${bare.slice(0, 41)}…` : bare
}

const SOUND_META: Record<SoundKey, { icon: string; label: string }> = {
  rain:  { icon: "🌧️", label: "Rain" },
  cafe:  { icon: "☕", label: "Cafe" },
  fire:  { icon: "🔥", label: "Fireplace" },
  lofi:  { icon: "🎵", label: "Lofi Music" },
  youtube: { icon: "📺", label: "YouTube" },
}

interface SoundMixerProps {
  muted: boolean
}

export function SoundMixer({ muted }: SoundMixerProps) {
  const s = useSettings()

  const isEnabled = (key: SoundKey) => {
    const map: Record<SoundKey, boolean> = { rain: s.rainEnabled, cafe: s.cafeEnabled, fire: s.fireEnabled, lofi: s.lofiEnabled, youtube: s.youtubeEnabled }
    return map[key]
  }

  const getVolume = (key: SoundKey) => {
    const map: Record<SoundKey, number> = { rain: s.rainVolume, cafe: s.cafeVolume, fire: s.fireVolume, lofi: s.lofiVolume, youtube: s.youtubeVolume }
    return map[key]
  }

  const handleMasterVolume = (v: number[]) => {
    const vol = v[0]
    s.setMasterVolume(vol)
    if (!muted) {
      SOUNDS.forEach(key => {
        if (isEnabled(key)) {
          setWebVolume(key, (getVolume(key) / 100) * (vol / 100))
        }
      })
    }
  }

  const handleVolume = (key: SoundKey, v: number[]) => {
    if (isEnabled(key) && !muted) {
      setWebVolume(key, (v[0] / 100) * (s.masterVolume / 100))
    }
    s.setSoundVolume(key, v[0])
  }

  const anyEnabled = SOUNDS.some(key => isEnabled(key))

  return (
    <div className="bg-card border rounded-xl p-4 shadow-sm space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Ambient Sounds</h3>
        {muted && <Badge variant="secondary">Muted</Badge>}
        {!muted && anyEnabled && <Badge>Playing</Badge>}
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-muted-foreground">Master Volume</span>
          <span className="text-xs text-muted-foreground font-mono">{s.masterVolume}%</span>
        </div>
        <Slider
          value={[s.masterVolume]}
          onValueChange={handleMasterVolume}
          max={100}
          step={5}
          disabled={muted}
        />
      </div>

      {SOUNDS.map(key => (
        <div key={key} className="space-y-1.5">
          <div className="flex items-center justify-between">
            <button
              onClick={() => {
                const willEnable = !isEnabled(key)
                s.toggleSound(key)
                if (muted) return
                if (willEnable) {
                  playSound(key, (getVolume(key) / 100) * (s.masterVolume / 100))
                } else {
                  stopSound(key)
                }
              }}
              className={`flex items-center gap-2 text-sm transition-opacity ${
                isEnabled(key) && !muted ? "opacity-100" : "opacity-50"
              }`}
              aria-label={`Toggle ${SOUND_META[key].label}`}
              aria-pressed={isEnabled(key)}
            >
              <span>{SOUND_META[key].icon}</span>
              <span className="font-medium">{SOUND_META[key].label}</span>
            </button>
            <span className="text-xs text-muted-foreground font-mono">{getVolume(key)}%</span>
          </div>
          <Slider
            value={[getVolume(key)]}
            onValueChange={v => handleVolume(key, v)}
            max={100}
            step={5}
            disabled={muted}
          />
          {key === "youtube" && (
            <>
              <YouTubeUrlInput muted={muted} />
              <YouTubeQueue />
            </>
          )}
        </div>
      ))}
    </div>
  )
}

// The YouTube row's link field. Saved into settings; a save while the sound
// is playing swaps the track immediately via playYouTubeUrl — that marks the
// content as chosen outside the settings flow, so the ambient-sound effect's
// re-runs (volume drags, other toggles) keep playing the new link instead of
// yanking playback back to the previously saved one. The effect stays as the
// reconciler for storage-driven changes like a reload or another tab.
function YouTubeUrlInput({ muted }: { muted: boolean }) {
  const s = useSettings()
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
      toast.error("Please enter a YouTube link")
      return
    }
    if (!parseYouTubeUrl(trimmed)) {
      toast.error("That doesn't look like a YouTube link", {
        description: "Paste a youtube.com/watch, youtu.be, or playlist link starting with https://",
      })
      return
    }
    // Mirror first so the player sees the new link this tick, then persist.
    setYouTubeUrl(trimmed)
    s.setYouTubeUrl(trimmed)
    if (s.youtubeEnabled && !muted) playYouTubeUrl(trimmed)
    toast.success("YouTube link saved")
  }

  return (
    <form
      className="flex gap-2 pl-7"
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

// The playback queue the now-playing card's Next button cycles through when
// the main link is a single video (a saved playlist advances inside YouTube's
// own ordering instead). Entries are validated and deduped against the main
// link and each other by ref key, so the same video can't appear twice under
// two URL spellings.
function YouTubeQueue() {
  const s = useSettings()
  const [value, setValue] = useState("")
  const queue = s.youtubeQueue ?? []

  const add = () => {
    const trimmed = value.trim()
    if (!trimmed) {
      toast.error("Please enter a YouTube link")
      return
    }
    if (!parseYouTubeUrl(trimmed)) {
      toast.error("That doesn't look like a YouTube link", {
        description: "Paste a youtube.com/watch, youtu.be, or playlist link starting with https://",
      })
      return
    }
    const key = youTubeRefKey(trimmed)
    if (key && key === youTubeRefKey(s.youtubeUrl ?? "")) {
      toast.error("That's already the main link")
      return
    }
    if (key && queue.some(u => youTubeRefKey(u) === key)) {
      toast.error("That link is already in the queue")
      return
    }
    if (queue.length >= 50) {
      toast.error("Queue is full", { description: "Remove a link before adding another (50 max)." })
      return
    }
    s.setYouTubeQueue([...queue, trimmed])
    setValue("")
    toast.success("Added to queue")
  }

  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir
    if (j < 0 || j >= queue.length) return
    const next = [...queue]
    ;[next[i], next[j]] = [next[j], next[i]]
    s.setYouTubeQueue(next)
  }

  const remove = (i: number) => {
    s.setYouTubeQueue(queue.filter((_, k) => k !== i))
  }

  return (
    <div className="space-y-1.5 pl-7">
      <p className="text-[11px] text-muted-foreground">
        Queue — the card&apos;s Next button cycles through these.
      </p>
      <form
        className="flex gap-2"
        onSubmit={e => {
          e.preventDefault()
          add()
        }}
      >
        <input
          type="text"
          inputMode="url"
          value={value}
          onChange={e => setValue(e.target.value)}
          placeholder="Add a link to the queue…"
          aria-label="Queue link"
          className="flex-1 px-3 py-1.5 rounded-lg border border-border/50 bg-transparent text-xs focus:outline-none focus:border-foreground/20"
        />
        <Button type="submit" size="icon" variant="outline" className="h-8 w-8 shrink-0" aria-label="Add to queue">
          <Plus className="h-4 w-4" />
        </Button>
      </form>
      {queue.length > 0 && (
        <ul className="space-y-1" aria-label="YouTube queue">
          {queue.map((u, i) => (
            <li key={`${i}-${u}`} className="flex items-center gap-0.5">
              <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground" title={u}>
                {shortUrl(u)}
              </span>
              <Button variant="ghost" size="icon" className="h-6 w-6" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up">
                <ChevronUp className="h-3.5 w-3.5" />
              </Button>
              <Button variant="ghost" size="icon" className="h-6 w-6" disabled={i === queue.length - 1} onClick={() => move(i, 1)} aria-label="Move down">
                <ChevronDown className="h-3.5 w-3.5" />
              </Button>
              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => remove(i)} aria-label="Remove">
                <X className="h-3.5 w-3.5" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
