"use client"

import { useEffect, useRef } from "react"
import { getYouTubePlayerInfo, seekYouTubeTo, toggleYouTubePlayback, type YouTubePlayerInfo } from "@/lib/audio"
import { startSilentAnchor, stopSilentAnchor } from "@/lib/audio/silent-anchor"
import { youTubeThumbnailUrl } from "@/lib/youtube"

interface Options {
  /** The YouTube sound is on, unmuted and holds a playable link. */
  active: boolean
  /** The now-playing card's polled player snapshot. */
  info: YouTubePlayerInfo | null
  onNext: () => void
  onPrevious: () => void
}

const ACTIONS = ["play", "pause", "nexttrack", "previoustrack", "seekto"] as const

function supported(): boolean {
  return typeof navigator !== "undefined" && "mediaSession" in navigator && typeof MediaMetadata !== "undefined"
}

// Some browsers throw on actions they don't know instead of ignoring them.
function setHandler(action: MediaSessionAction, handler: MediaSessionActionHandler | null): void {
  try {
    navigator.mediaSession.setActionHandler(action, handler)
  } catch {
    /* unsupported action */
  }
}

/**
 * Publishes the YouTube sound to the Media Session API: hardware media keys,
 * headset buttons and the OS now-playing surface drive play/pause, next,
 * previous and seek, and show the track's title and cover.
 *
 * Next/previous go through the card's own handlers so they walk the queue
 * and radio exactly like its buttons. See silent-anchor.ts for why a silent
 * clip plays alongside.
 */
export function useYouTubeMediaSession({ active, info, onNext, onPrevious }: Options): void {
  // Latest callbacks for the long-lived handlers — re-registering on every
  // render (the card re-renders on each 500ms poll) would churn the session.
  const nextRef = useRef(onNext)
  const previousRef = useRef(onPrevious)
  useEffect(() => {
    nextRef.current = onNext
    previousRef.current = onPrevious
  })

  useEffect(() => {
    if (!active || !supported()) return
    startSilentAnchor()
    // The live player state, not the polled snapshot: "pause" pressed twice
    // inside one poll interval must not toggle playback back on.
    const playing = () => getYouTubePlayerInfo()?.playing ?? false
    setHandler("play", () => {
      if (!playing()) toggleYouTubePlayback()
    })
    setHandler("pause", () => {
      if (playing()) toggleYouTubePlayback()
    })
    setHandler("nexttrack", () => nextRef.current())
    setHandler("previoustrack", () => previousRef.current())
    setHandler("seekto", details => {
      if (typeof details.seekTime === "number") seekYouTubeTo(details.seekTime)
    })
    return () => {
      ACTIONS.forEach(action => setHandler(action, null))
      navigator.mediaSession.metadata = null
      navigator.mediaSession.playbackState = "none"
      try {
        navigator.mediaSession.setPositionState()
      } catch {
        /* not supported */
      }
      stopSilentAnchor()
    }
  }, [active])

  const title = info?.title ?? ""
  const videoId = info?.videoId ?? null
  useEffect(() => {
    if (!active || !supported()) return
    navigator.mediaSession.metadata = new MediaMetadata({
      title: title || "YouTube",
      artist: "Clovork",
      artwork: videoId ? [{ src: youTubeThumbnailUrl(videoId), sizes: "320x180", type: "image/jpeg" }] : [],
    })
  }, [active, title, videoId])

  const hasInfo = !!info
  const playing = info?.playing ?? false
  useEffect(() => {
    if (!active || !supported()) return
    // The anchor clip never pauses, so the real state is stated explicitly.
    navigator.mediaSession.playbackState = !hasInfo ? "none" : playing ? "playing" : "paused"
  }, [active, hasInfo, playing])

  const duration = info?.duration ?? 0
  const position = Math.floor(info?.currentTime ?? 0)
  useEffect(() => {
    if (!active || !supported()) return
    try {
      // Live streams report no duration, and a position past the end throws.
      if (duration > 0 && position <= duration) {
        navigator.mediaSession.setPositionState({ duration, position, playbackRate: 1 })
      } else {
        navigator.mediaSession.setPositionState()
      }
    } catch {
      /* not supported */
    }
  }, [active, duration, position])
}
