"use client"

import { useEffect, useRef, useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { Music, Pause, Play, SkipForward } from "lucide-react"
import Image from "next/image"
import { useSettings } from "@/hooks/use-settings"
import {
  getYouTubePlayerInfo,
  nextYouTubeTrack,
  playYouTubeUrl,
  seekYouTubeTo,
  startYouTubeRadio,
  toggleYouTubePlayback,
  type YouTubePlayerInfo,
} from "@/lib/audio"
import { nextQueueUrl, parseYouTubeUrl, youTubeThumbnailUrl } from "@/lib/youtube"
import { splitClock } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"

const clock = (totalSeconds: number) => splitClock(Math.max(0, Math.floor(totalSeconds))).join(":")

// Viewport gate for a desktop-only card — matches the lg breakpoint so JS
// stops polling (and the card unmounts) on the device classes where the CSS
// used to hide it. Initialised false so SSR/hydration render the same thing.
function useMinWidth(px: number): boolean {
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

/**
 * Mini "now playing" card for the YouTube sound — the desktop twin of the
 * BreakSuggestions corner slot (fixed top-8 left-8 z-30). Shows the cover
 * thumbnail, track title, a seekable progress bar and play/pause + next.
 *
 * "Next" walks whatever the player holds: a saved playlist or a radio mix
 * (audio.ts loads RD mixes) advances inside YouTube's ordering; a single
 * video moves through the user's queue (settings.youtubeQueue) cyclically
 * and, with no queue, hands off to the radio mix.
 *
 * audio.ts deliberately stays React/store-free (circular import), so the
 * card polls its plain snapshot getter on a short interval instead of
 * subscribing. Hidden when the sound is off, muted, the viewport is narrow,
 * or the saved link isn't a playable YouTube URL; a skeleton renders until
 * the player reports state.
 */
export function NowPlayingCard({ muted }: { muted: boolean }) {
  const s = useSettings()
  const linkRef = parseYouTubeUrl(s.youtubeUrl ?? "")
  const wide = useMinWidth(1024)
  const visible = !!s.youtubeEnabled && !muted && !!linkRef && wide

  const [info, setInfo] = useState<YouTubePlayerInfo | null>(null)
  // While the user drags the seek bar the 500ms poll must not fight the thumb
  const [scrub, setScrub] = useState<number | null>(null)
  // A committed seek holds the thumb at its target until a poll confirms the
  // player actually landed there — clearing immediately would flash the thumb
  // back to the pre-seek position for up to one poll interval.
  const [seekHold, setSeekHold] = useState<number | null>(null)

  // Mirror state for the interval closure + release tracking (refs read in
  // the poll; states drive the render). Active pointers are tracked by id —
  // pointerup and lostpointercapture both fire for one release, and a second
  // finger mid-drag must keep the scrub guard alive after the first lifts.
  const scrubRef = useRef<number | null>(null)
  const scrubAtRef = useRef(0)
  const seekRef = useRef<number | null>(null)
  const seekAtRef = useRef(0)
  const holdingRef = useRef(false)
  const pointersRef = useRef<Set<number>>(new Set())
  useEffect(() => {
    scrubRef.current = scrub
    seekRef.current = seekHold
  })

  // Dropping out of view (sound off / muted / narrow) clears the stale
  // snapshot — render-phase adjustment, the codebase's replacement for
  // setState-in-effect
  const [prevVisible, setPrevVisible] = useState(visible)
  if (prevVisible !== visible) {
    setPrevVisible(visible)
    setInfo(null)
    setScrub(null)
    setSeekHold(null)
  }

  useEffect(() => {
    if (!visible) return
    const tick = () => {
      const snapshot = getYouTubePlayerInfo()
      setInfo(snapshot)
      const now = Date.now()
      // A drag released without a commit (returned to its starting step, or
      // the slider disabled mid-drag by a buffering track) fires no commit —
      // show the polled truth again instead of freezing on the stale drag.
      if (scrubRef.current !== null && !holdingRef.current && now - scrubAtRef.current > 1500) {
        setScrub(null)
      }
      // Held seek: release once a poll reports the landed time (either side
      // of the target — seeks drift a little), or give up after 3s.
      if (seekRef.current !== null) {
        const t = snapshot?.currentTime ?? -1
        if (Math.abs(t - seekRef.current) <= 2 || now - seekAtRef.current > 3000) {
          setSeekHold(null)
        }
      }
    }
    tick()
    const id = setInterval(tick, 500)
    return () => {
      clearInterval(id)
    }
  }, [visible])

  // The thumbnail follows the ACTUAL current track (it advances on playlists);
  // a new track gets a fresh chance to load its cover. Render-phase adjustment
  // (the codebase's replacement for setState-in-effect, see sound-mixer).
  const videoId = info?.videoId ?? null
  const [prevVideoId, setPrevVideoId] = useState<string | null>(null)
  const [imgFailed, setImgFailed] = useState(false)
  if (videoId !== prevVideoId) {
    setPrevVideoId(videoId)
    setImgFailed(false)
    // A track change invalidates any in-flight seek: the held target belonged
    // to the old track, and pinning the thumb there shows a wrong clock for
    // up to the 3s hold timeout.
    setScrub(null)
    setSeekHold(null)
  }

  const loading = !info
  // A ready player with no title AND no video has nothing loaded (embed
  // disabled, video removed) — "Loading…" forever would be a lie, and Play
  // can never start anything.
  const broken = !!info && !info.title && !info.videoId
  const duration = info?.duration ?? 0
  const position = scrub ?? seekHold ?? (info ? Math.floor(info.currentTime) : 0)

  const handleNext = () => {
    if (info?.isPlaylist) {
      nextYouTubeTrack()
      return
    }
    const next = nextQueueUrl(s.youtubeUrl ?? null, s.youtubeQueue ?? [], info?.loadedRefKey ?? null)
    if (next) playYouTubeUrl(next)
    else startYouTubeRadio()
  }

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="now-playing"
          initial={{ opacity: 0, y: 10, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -10, scale: 0.95 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="fixed top-8 left-8 z-30 w-64 rounded-2xl border border-border bg-background/70 backdrop-blur-2xl shadow-2xl overflow-hidden"
        >
          <div className="flex items-center gap-2.5 p-3 pb-2">
            <div className="relative h-12 w-20 shrink-0 overflow-hidden rounded-lg bg-muted/50">
              {videoId && !imgFailed ? (
                <Image
                  src={youTubeThumbnailUrl(videoId)}
                  alt=""
                  fill
                  sizes="80px"
                  className="object-cover"
                  onError={() => setImgFailed(true)}
                />
              ) : (
                <Music className="absolute inset-0 m-auto h-5 w-5 text-muted-foreground" aria-hidden />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p
                className={`truncate text-xs font-medium ${broken ? "text-destructive" : ""}`}
                title={info?.title || undefined}
              >
                {broken ? "Can't play this link" : info?.title || "Loading…"}
              </p>
              <p className="font-mono text-[11px] text-muted-foreground">
                {clock(position)} / {duration > 0 ? clock(duration) : "—"}
              </p>
            </div>
          </div>

          <div className="space-y-1.5 px-3 pb-3">
            <div
              onPointerDownCapture={e => {
                pointersRef.current.add(e.pointerId)
                holdingRef.current = true
              }}
              onPointerUpCapture={e => {
                pointersRef.current.delete(e.pointerId)
                if (pointersRef.current.size === 0) holdingRef.current = false
              }}
              onPointerCancelCapture={e => {
                pointersRef.current.delete(e.pointerId)
                if (pointersRef.current.size === 0) holdingRef.current = false
              }}
              onLostPointerCapture={e => {
                pointersRef.current.delete(e.pointerId)
                if (pointersRef.current.size === 0) holdingRef.current = false
              }}
            >
              <Slider
                value={[Math.min(position, Math.max(1, Math.floor(duration)))]}
                max={Math.max(1, Math.floor(duration))}
                step={1}
                disabled={loading || broken || duration <= 0}
                onValueChange={v => {
                  scrubAtRef.current = Date.now()
                  setScrub(v[0])
                }}
                onValueCommit={v => {
                  seekYouTubeTo(v[0])
                  scrubAtRef.current = 0
                  setScrub(null)
                  seekAtRef.current = Date.now()
                  setSeekHold(v[0])
                }}
                aria-label="Seek"
              />
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                disabled={loading || broken}
                onClick={() => toggleYouTubePlayback()}
                aria-label={info?.playing ? "Pause" : "Play"}
              >
                {info?.playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                disabled={loading || broken}
                onClick={handleNext}
                aria-label="Next track"
              >
                <SkipForward className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
