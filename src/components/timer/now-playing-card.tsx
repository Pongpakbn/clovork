"use client"

import { memo, useCallback, useEffect, useRef, useState } from "react"
import { AnimatePresence, motion, Reorder, useDragControls, useMotionValue } from "framer-motion"
import { ChevronDown, Eye, EyeOff, GripVertical, Mic2, Music, Palette, Pause, Play, Plus, Search, SkipBack, SkipForward, X } from "lucide-react"
import Image from "next/image"
import { toast } from "sonner"
import { useSettings } from "@/hooks/use-settings"
import { useYouTubeMediaSession } from "@/hooks/use-media-session"
import {
  getYouTubePlayerInfo,
  nextYouTubeTrack,
  playYouTubeUrl,
  previousYouTubeTrack,
  restartYouTubeTrack,
  seekYouTubeTo,
  startYouTubeRadio,
  toggleYouTubePlayback,
  youTubeLoadedRefKey,
  type YouTubePlayerInfo,
} from "@/lib/audio"
import { nextQueueUrl, parseYouTubeUrl, previousQueueUrl, youTubeRefKey, youTubeThumbnailUrl } from "@/lib/youtube"
import { splitClock } from "@/lib/utils"
import { YT_PLAYER_HOST_ID } from "@/lib/audio"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { CoverLyrics, LyricsPanel, SKIN_LABELS, SongIsland } from "@/components/timer/player-skins"
import { PLAYER_SKINS } from "@/lib/store/types"

const startsWithHttp = (s: string) => s.toLowerCase().startsWith("http://") || s.toLowerCase().startsWith("https://")

const clock = (totalSeconds: number) => splitClock(Math.max(0, Math.floor(totalSeconds))).join(":")

// Compact row label for a queued link — strip the scheme so "youtu.be/…"
// fits the narrow card column (same treatment the mixer used).
const shortUrl = (u: string) => {
  const bare = u.replace(/^https?:\/\/(www\.)?/i, "")
  return bare.length > 42 ? `${bare.slice(0, 41)}…` : bare
}

// ── Queue panel metadata ────────────────────────────────────────────────────
// Titles for queued links come from YouTube's public oEmbed endpoint (no
// key, called once per link and cached for the session). A failed fetch —
// offline, dead video, blocked — caches null and the row falls back to the
// short URL over a placeholder icon.
interface YtMeta {
  title: string
  thumb?: string
}

const metaCache = new Map<string, Promise<YtMeta | null>>()
function fetchQueueMeta(url: string): Promise<YtMeta | null> {
  const hit = metaCache.get(url)
  if (hit) return hit
  // youtube.com's oEmbed sends no CORS headers, so this goes through our
  // own /api/yt-meta proxy — a direct call here would always fail.
  const p = fetch(`/api/yt-meta?url=${encodeURIComponent(url)}`)
    .then(r => {
      // Only a 404 is a lasting answer; throttling/outages may recover, so
      // forget them and let the next mount try again.
      if (!r.ok && r.status !== 404) metaCache.delete(url)
      return r.ok ? r.json() : null
    })
    .then((d): YtMeta | null =>
      d && typeof d.title === "string"
        ? { title: d.title, thumb: typeof d.thumbnail_url === "string" ? d.thumbnail_url : undefined }
        : null,
    )
    .catch(() => {
      metaCache.delete(url)
      return null
    })
  metaCache.set(url, p)
  return p
}

function useQueueMeta(url: string): YtMeta | null {
  const [meta, setMeta] = useState<YtMeta | null>(null)
  useEffect(() => {
    let alive = true
    fetchQueueMeta(url).then(m => {
      if (alive) setMeta(m)
    })
    return () => {
      alive = false
    }
  }, [url])
  return meta
}

// One row of the expanded queue: cover thumbnail (direct from i.ytimg.com
// for videos, oEmbed's for playlists), oEmbed title or short-URL fallback,
// click to play, X to remove, grip to drag-reorder (handle-only — the row
// body must stay a click target). The currently loaded entry is highlighted.
function QueueRow({ url, active, onPlay, onRemove, onDragEnd }: {
  url: string
  active: boolean
  onPlay: () => void
  onRemove: () => void
  onDragEnd: () => void
}) {
  const meta = useQueueMeta(url)
  const [imgFailed, setImgFailed] = useState(false)
  const rowControls = useDragControls()
  const videoId = parseYouTubeUrl(url)?.videoId
  const src = videoId ? youTubeThumbnailUrl(videoId) : meta?.thumb ?? null
  const label = meta?.title ?? shortUrl(url)
  return (
    <Reorder.Item
      value={url}
      dragListener={false}
      dragControls={rowControls}
      onDragEnd={onDragEnd}
      className="flex items-center gap-0.5"
    >
      <button
        type="button"
        onPointerDown={e => rowControls.start(e)}
        aria-label={`Reorder ${label}`}
        title="Drag to reorder"
        className="shrink-0 cursor-grab touch-none select-none text-muted-foreground/50 hover:text-muted-foreground active:cursor-grabbing"
      >
        <GripVertical className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={onPlay}
        title={label}
        className={`flex min-w-0 flex-1 items-center gap-2 rounded-lg p-1 text-left transition-colors hover:bg-foreground/5 ${active ? "bg-foreground/10" : ""}`}
      >
        <span className="relative h-8 w-14 shrink-0 overflow-hidden rounded bg-muted/50">
          {src && !imgFailed ? (
            <Image
              src={src}
              alt=""
              fill
              sizes="56px"
              className="object-cover"
              draggable={false}
              onError={() => setImgFailed(true)}
            />
          ) : (
            <Music className="absolute inset-0 m-auto h-3.5 w-3.5 text-muted-foreground" aria-hidden />
          )}
        </span>
        <span className={`min-w-0 flex-1 truncate text-[11px] ${active ? "font-medium text-foreground" : "text-muted-foreground"}`}>
          {label}
        </span>
      </button>
      <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0" onClick={onRemove} aria-label={`Remove ${label}`}>
        <X className="h-3.5 w-3.5" />
      </Button>
    </Reorder.Item>
  )
}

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
 * thumbnail, track title, a seekable progress bar and previous +
 * play/pause + next. The header is a drag surface: the card can be parked
 * anywhere on screen (offsets persist in settings; double-click the header
 * to reset).
 *
 * "Next" walks whatever the player holds: a saved playlist or a radio mix
 * (audio.ts loads RD mixes) advances inside YouTube's ordering; a single
 * video moves through the user's queue (settings.youtubeQueue) cyclically
 * and, with no queue, hands off to the radio mix. A track that plays to its
 * end auto-advances the same way (audio.ts handles ENDED directly, so it
 * works with the card hidden). "Previous" is its mirror: playlists step
 * back inside the player, the queue walks backwards cyclically, and a lone
 * single video restarts the current track.
 *
 * The audio layer deliberately stays React/store-free, so the
 * card polls its plain snapshot getter on a short interval instead of
 * subscribing. Hidden when the sound is off, muted, the viewport is narrow,
 * or the saved link isn't a playable YouTube URL; a skeleton renders until
 * the player reports state.
 */
// Memoized: `muted` is the only prop from the dashboard. The card has its
// own 500ms player poll, but the timer's per-second re-render must not add a
// second, full re-render of this subtree on top.
export const NowPlayingCard = memo(function NowPlayingCard({ muted }: { muted: boolean }) {
  const s = useSettings()
  const linkRef = parseYouTubeUrl(s.youtubeUrl ?? "")
  const wide = useMinWidth(1024)
  const visible = !!s.youtubeEnabled && !muted && !!linkRef

  const [info, setInfo] = useState<YouTubePlayerInfo | null>(null)
  // While the user drags the seek bar the 500ms poll must not fight the thumb
  const [scrub, setScrub] = useState<number | null>(null)
  // A committed seek holds the thumb at its target until a poll confirms the
  // player actually landed there — clearing immediately would flash the thumb
  // back to the pre-seek position for up to one poll interval.
  const [seekHold, setSeekHold] = useState<number | null>(null)
  // The queue panel behind the header chevron, and its link input.
  const [queueOpen, setQueueOpen] = useState(false)
  const [queueInput, setQueueInput] = useState("")
  // YouTube search from the queue field: typing words instead of a link searches.
  const [results, setResults] = useState<{ id: string; title: string; channel: string; thumb: string }[] | null>(null)
  const [searching, setSearching] = useState(false)
  // Order while a row is being dragged. onReorder fires on every swap
  // mid-drag; persisting each one wrote the whole settings blob to storage
  // over and over, so the draft lives here and is saved once on drop.
  const [draftQueue, setDraftQueue] = useState<string[] | null>(null)
  const draftQueueRef = useRef<string[] | null>(null)
  const queue = draftQueue ?? s.youtubeQueue ?? []
  const updateDraft = (q: string[]) => {
    draftQueueRef.current = q
    setDraftQueue(q)
  }
  const commitDraft = () => {
    const q = draftQueueRef.current
    draftQueueRef.current = null
    setDraftQueue(null)
    if (q) s.setYouTubeQueue(q)
  }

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

  // A track change (playlists advance by themselves) invalidates in-flight
  // seeks. Render-phase adjustment (the codebase's replacement for
  // setState-in-effect, see sound-mixer).
  const videoId = info?.videoId ?? null
  const [prevVideoId, setPrevVideoId] = useState<string | null>(null)
  if (videoId !== prevVideoId) {
    setPrevVideoId(videoId)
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
  const skin = s.playerSkin ?? "spotify"
  // A styled skin stands in for the video; the eye button on the card brings it back.
  const cover = skin === "spotify"
  const hideVideo = skin === "island" && !s.playerShowVideo
  const position = scrub ?? seekHold ?? (info ? Math.floor(info.currentTime) : 0)

  // ── Drag-to-move ────────────────────────────────────────────────────────
  // The card drifts from its fixed top-left home by x/y offsets, persisted
  // in settings so the spot survives reloads. Only the header starts a drag
  // (dragListener={false}) — the seek bar and buttons beneath must keep
  // working as controls, not become drag surfaces.
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const dragControls = useDragControls()
  const cardRef = useRef<HTMLDivElement | null>(null)
  const slotRef = useRef<HTMLDivElement | null>(null)
  const draggingRef = useRef(false)

  // Nudge the card back inside the viewport (4px margin) after a drag or a
  // window resize — offsets are trusted only at apply time.
  const commitPos = useCallback(() => {
    const el = cardRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    let dx = 0
    let dy = 0
    if (r.left < 4) dx = 4 - r.left
    else if (r.right > window.innerWidth - 4) dx = window.innerWidth - 4 - r.right
    if (r.top < 4) dy = 4 - r.top
    else if (r.bottom > window.innerHeight - 4) dy = window.innerHeight - 4 - r.bottom
    if (dx) x.set(x.get() + dx)
    if (dy) y.set(y.get() + dy)
  }, [x, y])

  // Saved offsets apply on every settings change unless a drag is live; a
  // restore re-clamps in case the window shrank since the position was
  // saved (the 0,0 home never needs it at the card's desktop-only widths).
  useEffect(() => {
    if (draggingRef.current) return
    x.set(s.nowPlayingX ?? 0)
    y.set(s.nowPlayingY ?? 0)
    if ((s.nowPlayingX ?? 0) === 0 && (s.nowPlayingY ?? 0) === 0) return
    const id = requestAnimationFrame(commitPos)
    return () => cancelAnimationFrame(id)
  }, [s.nowPlayingX, s.nowPlayingY, x, y, commitPos])

  // Pin the permanent player host over this card's slot (and keep it there
  // through drags, scale animations and resizes) while the card is visible.
  useEffect(() => {
    if (!visible || hideVideo) return
    const host = document.getElementById(YT_PLAYER_HOST_ID)
    if (!host) return
    let raf = 0
    let last = ""
    const sync = () => {
      const r = slotRef.current?.getBoundingClientRect()
      if (r) {
        // Cover mode: the slot is the whole portrait card, so the 16:9 player is scaled to
        // fill it (like a phone's looping canvas) and clipped to the card's rounded rect.
        let css: string
        if (cover) {
          // Overscan so YouTube's own chrome (title strip, logo, end-of-video suggestions)
          // lands outside the clip and only the picture shows.
          const w = Math.max(r.width, (r.height * 16) / 9) * 1.35
          const h = Math.max(r.height, (r.width * 9) / 16) * 1.35
          const ox = (w - r.width) / 2
          const oy = (h - r.height) / 2
          css = `position:fixed;z-index:40;display:block;left:${r.left - ox}px;top:${r.top - oy}px;width:${w}px;height:${h}px;clip-path:inset(${oy}px ${ox}px ${oy}px ${ox}px round 16px);`
        } else {
          css = `position:fixed;z-index:40;display:block;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;`
        }
        // Only touch the style when the slot actually moved — a write per
        // frame forces a style recalc for as long as the music plays.
        if (css !== last) {
          host.style.cssText = css
          last = css
        }
      }
      raf = requestAnimationFrame(sync)
    }
    sync()
    return () => {
      cancelAnimationFrame(raf)
      host.style.display = "none"
    }
  }, [visible, hideVideo, cover])

  const handleNext = () => {
    if (info?.isPlaylist) {
      nextYouTubeTrack()
      return
    }
    // The live loaded key, not the polled snapshot — a snapshot up to one
    // poll interval stale made two quick presses compute the same next
    // entry twice (the track repeated instead of advancing).
    const currentKey = youTubeLoadedRefKey() ?? info?.loadedRefKey ?? null
    const next = nextQueueUrl(s.youtubeUrl ?? null, s.youtubeQueue ?? [], currentKey)
    if (next) playYouTubeUrl(next)
    else startYouTubeRadio()
  }

  // Mirror of handleNext: a playlist/radio steps back inside the player, the
  // queue walks backwards cyclically, and a lone single video — nothing
  // behind it — restarts the current track from the top.
  const handlePrevious = () => {
    if (info?.isPlaylist) {
      previousYouTubeTrack()
      return
    }
    // Same key discipline as Next — the live loaded ref, not the snapshot.
    const currentKey = youTubeLoadedRefKey() ?? info?.loadedRefKey ?? null
    const prev = previousQueueUrl(s.youtubeUrl ?? null, s.youtubeQueue ?? [], currentKey)
    if (prev) playYouTubeUrl(prev)
    else restartYouTubeTrack()
  }

  // Hardware media keys and the OS now-playing surface share these handlers,
  // so they walk the queue and radio exactly like the buttons below.
  useYouTubeMediaSession({ active: visible, info, onNext: handleNext, onPrevious: handlePrevious })

  // Card-side queue entry. The main link lives in the mixer's YouTube field —
  // the card only renders once one is set, so every link pasted here joins
  // the queue. Same validation rules the queue always had: parseable, not a
  // dupe of the main link or of another entry, 50 max.
  // Words (not a link) go to /api/yt-search, which proxies the YouTube Data API.
  const runSearch = async (q: string) => {
    setSearching(true)
    try {
      const res = await fetch(`/api/yt-search?q=${encodeURIComponent(q)}`)
      if (res.status === 503) {
        toast.error("Search isn't set up yet", { description: "The site owner needs to add a YOUTUBE_API_KEY. You can still paste a link." })
        return
      }
      if (!res.ok) {
        toast.error(res.status === 429 ? "Too many searches — try again in a minute" : "Search failed")
        return
      }
      const data = (await res.json()) as { items?: { id: string; title: string; channel: string; thumb: string }[] }
      setResults(data.items ?? [])
    } catch {
      toast.error("Search failed")
    } finally {
      setSearching(false)
    }
  }

  const addToQueue = (link?: string) => {
    const trimmed = (link ?? queueInput).trim()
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
    if (key && (s.youtubeQueue ?? []).some(u => youTubeRefKey(u) === key)) {
      toast.error("That link is already in the queue")
      return
    }
    if ((s.youtubeQueue ?? []).length >= 50) {
      toast.error("Queue is full", { description: "Remove a link before adding another (50 max)." })
      return
    }
    s.setYouTubeQueue([...(s.youtubeQueue ?? []), trimmed])
    if (!link) setQueueInput("")
    toast.success("Added to queue")
  }

  const toolbarEl = (
    <>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 shrink-0"
              aria-label={`Style: ${SKIN_LABELS[skin]} (click to change)`}
              title={`Style: ${SKIN_LABELS[skin]}`}
              onClick={() => s.setPlayerSkin(PLAYER_SKINS[(PLAYER_SKINS.indexOf(skin) + 1) % PLAYER_SKINS.length])}
              onPointerDown={e => e.stopPropagation()}
              onDoubleClick={e => e.stopPropagation()}
            >
              <Palette className="h-4 w-4" />
            </Button>
            {skin === "island" && (
              <Button
                variant="ghost"
                size="icon"
                className={`h-7 w-7 shrink-0 ${s.playerShowVideo ? "text-foreground" : "text-muted-foreground"}`}
                aria-pressed={!!s.playerShowVideo}
                aria-label={s.playerShowVideo ? "Hide video" : "Show video"}
                title={s.playerShowVideo ? "Hide the YouTube video" : "Show the YouTube video"}
                onClick={() => s.setPlayerShowVideo(!s.playerShowVideo)}
                onPointerDown={e => e.stopPropagation()}
                onDoubleClick={e => e.stopPropagation()}
              >
                {s.playerShowVideo ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
              </Button>
            )}
            {!cover && (<Button
              variant="ghost"
              size="icon"
              className={`h-7 w-7 shrink-0 ${s.playerLyrics ? "text-foreground" : "text-muted-foreground"}`}
              aria-pressed={!!s.playerLyrics}
              aria-label={s.playerLyrics ? "Hide lyrics" : "Show lyrics"}
              title="Lyrics (best effort, matched from the video title)"
              onClick={() => s.setPlayerLyrics(!s.playerLyrics)}
              onPointerDown={e => e.stopPropagation()}
              onDoubleClick={e => e.stopPropagation()}
            >
              <Mic2 className="h-4 w-4" />
            </Button>)}
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 shrink-0"
              aria-expanded={queueOpen}
              aria-label={queueOpen ? "Hide queue" : "Show queue"}
              onClick={() => setQueueOpen(o => !o)}
              // The chevron lives on the drag surface but must behave as a
              // plain button — no drag from its presses, no position reset
              // from a double-click.
              onPointerDown={e => e.stopPropagation()}
              onDoubleClick={e => e.stopPropagation()}
            >
              <ChevronDown className={`h-4 w-4 transition-transform ${queueOpen ? "rotate-180" : ""}`} />
            </Button>
    </>
  )

  const controlsEl = (
    <div
className={`${cover ? "relative space-y-2 px-4 pb-5" : "space-y-1.5 px-3 pb-3"} ${skin === "island" ? "hidden" : ""}`}
    >
      {cover && (
        <div className="flex items-center gap-3 pb-1">
          {info?.videoId && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={youTubeThumbnailUrl(info.videoId)} alt="" className="h-12 w-12 shrink-0 rounded-md object-cover shadow-lg" draggable={false} />
          )}
          <p className={`line-clamp-2 min-w-0 text-lg font-bold leading-snug ${broken ? "text-destructive" : ""}`} title={info?.title || undefined}>
            {broken ? "Can't play this link" : info?.title || "Loading…"}
          </p>
        </div>
      )}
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
      {cover && (
        <div className="flex justify-between font-mono text-[10px] text-muted-foreground">
          <span>{clock(position)}</span>
          <span>{duration > 0 ? clock(duration) : "—"}</span>
        </div>
      )}
      <div className={`flex items-center ${cover ? "justify-center gap-8 pt-1" : "gap-1"}`}>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          disabled={loading || broken}
          onClick={handlePrevious}
          aria-label="Previous track"
        >
          <SkipBack className="h-4 w-4" />
        </Button>
        <Button
          variant={cover ? "default" : "ghost"}
          size="icon"
          className={cover ? "h-14 w-14 rounded-full [&_svg]:size-6" : "h-8 w-8"}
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
  )

  return (
    <>
      {visible && skin === "island" && (
        <SongIsland
          title={info?.title ?? ""}
          cover={info?.videoId ? youTubeThumbnailUrl(info.videoId) : null}
          playing={!!info?.playing}
          progress={0}
          duration={duration}
          position={position}
          disabled={loading || broken}
          onPrevious={handlePrevious}
          onToggle={() => toggleYouTubePlayback()}
          onNext={handleNext}
          onSeek={t => {
            seekYouTubeTo(t)
            seekAtRef.current = Date.now()
            setSeekHold(t)
          }}
        />
      )}
    <AnimatePresence>
      {visible && (
        <motion.div
          key="now-playing"
          ref={cardRef}
          drag={wide}
          dragListener={false}
          dragControls={dragControls}
          dragMomentum={false}
          style={wide ? { x, y } : undefined}
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          onDragStart={() => {
            draggingRef.current = true
          }}
          onDragEnd={() => {
            draggingRef.current = false
            commitPos()
            s.setNowPlayingPos(Math.round(x.get()), Math.round(y.get()))
          }}
          whileDrag={{ cursor: "grabbing" }}
          className={`group fixed overflow-hidden rounded-2xl shadow-2xl ${
            cover ? "z-[45] flex min-h-[min(34rem,calc(100dvh-4rem))] flex-col text-white" : "z-30 border border-border bg-background/70 backdrop-blur-2xl"
          } ${wide ? `left-8 top-8 ${cover ? "w-[22rem]" : "w-64"}` : "inset-x-3 bottom-3 mx-auto max-w-sm"}`}
        >
          <div
            onPointerDown={e => wide && dragControls.start(e)}
            onDoubleClick={() => {
              x.set(0)
              y.set(0)
              s.setNowPlayingPos(0, 0)
            }}
            title={wide ? "Drag to move · double-click to reset" : undefined}
            className={`relative flex select-none items-center gap-2.5 p-3 pb-2 ${cover ? "[&_button]:text-white [&_span]:text-white/80 " : ""}${
              wide ? "cursor-grab touch-none active:cursor-grabbing" : ""
            } ${
              ""
            }`}
          >
            {cover && <span className="flex-1 text-xs font-medium text-muted-foreground">Now playing</span>}
            <div className={`min-w-0 flex-1 ${cover ? "hidden" : ""}`}>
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
            {toolbarEl}
          </div>

          {/* The real player (YouTube's policy asks for at least 200×200 and
              an unobstructed view). The permanent host div is pinned over this
              slot — see the effect above. */}
          {!hideVideo && (
            <div
              ref={slotRef}
              className={cover ? "pointer-events-none absolute inset-0 rounded-2xl" : "mx-3 mb-2 h-50 rounded-lg bg-muted/50"}
              aria-hidden
            />
          )}
          {cover && <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/55 via-black/0 to-black/90" aria-hidden />}
          {cover ? (
            <div className="relative flex min-h-48 flex-1 items-end px-4 pb-3">
              <CoverLyrics title={info?.title ?? ""} duration={duration} position={position} />
            </div>
          ) : (
            s.playerLyrics && <LyricsPanel title={info?.title ?? ""} duration={duration} position={position} />
          )}

          {controlsEl}

          <AnimatePresence initial={false}>
            {queueOpen && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.25, ease: "easeOut" }}
                className={`relative overflow-hidden border-t ${cover ? "border-white/10 bg-black/70 backdrop-blur-xl" : "border-border/50"}`}
                // The card may sit near the screen's bottom edge — once the
                // panel has expanded, nudge the whole card back in bounds.
                onAnimationComplete={commitPos}
              >
                <div className="space-y-2 p-3 pt-2.5">
                  <form
                    className="flex gap-1.5"
                    onSubmit={e => {
                      e.preventDefault()
                      const q = queueInput.trim()
                      if (!q) {
                        toast.error("Type a song name or paste a YouTube link")
                      } else if (parseYouTubeUrl(q) || startsWithHttp(q)) {
                        setResults(null)
                        addToQueue()
                      } else {
                        runSearch(q)
                      }
                    }}
                  >
                    <input
                      type="text"
                      inputMode="url"
                      value={queueInput}
                      onChange={e => setQueueInput(e.target.value)}
                      placeholder="Search YouTube or paste a link…"
                      aria-label="Search YouTube or add a link"
                      className="min-w-0 flex-1 px-2.5 py-1.5 rounded-lg border border-border/50 bg-transparent text-xs focus:outline-none focus:border-foreground/20"
                    />
                    <Button type="submit" size="icon" variant="outline" className="h-7 w-7 shrink-0" aria-label="Add to queue">
                      {searching ? <Search className="h-3.5 w-3.5 animate-pulse" /> : <Search className="h-3.5 w-3.5" />}
                    </Button>
                  </form>
                  {results && (
                    <ul className="max-h-56 space-y-0.5 overflow-y-auto scrollbar-hide" aria-label="Search results">
                      {results.length === 0 && <li className="text-[11px] text-muted-foreground">No results.</li>}
                      {results.map(r => (
                        <li key={r.id} className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              playYouTubeUrl(`https://www.youtube.com/watch?v=${r.id}`)
                              setResults(null)
                              setQueueInput("")
                            }}
                            title={`Play: ${r.title}`}
                            className="flex min-w-0 flex-1 items-center gap-2 rounded-lg p-1 text-left transition-colors hover:bg-foreground/10"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={r.thumb} alt="" className="h-8 w-14 shrink-0 rounded object-cover" draggable={false} />
                            <span className="min-w-0">
                              <span className="block truncate text-xs">{r.title}</span>
                              <span className="block truncate text-[10px] text-muted-foreground">{r.channel}</span>
                            </span>
                          </button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 shrink-0"
                            aria-label={`Add to queue: ${r.title}`}
                            title="Add to queue"
                            onClick={() => addToQueue(`https://www.youtube.com/watch?v=${r.id}`)}
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </Button>
                        </li>
                      ))}
                    </ul>
                  )}
                  {queue.length > 0 ? (
                    <Reorder.Group
                      axis="y"
                      as="ul"
                      values={queue}
                      onReorder={updateDraft}
                      className="max-h-48 space-y-0.5 overflow-y-auto scrollbar-hide"
                      aria-label="YouTube queue"
                    >
                      {queue.map(u => (
                        <QueueRow
                          key={u}
                          url={u}
                          active={youTubeRefKey(u) === (youTubeLoadedRefKey() ?? info?.loadedRefKey)}
                          onPlay={() => playYouTubeUrl(u)}
                          onRemove={() => s.setYouTubeQueue((s.youtubeQueue ?? []).filter(q => q !== u))}
                          onDragEnd={commitDraft}
                        />
                      ))}
                    </Reorder.Group>
                  ) : (
                    <p className="text-[11px] text-muted-foreground">
                      Queue is empty — Next hands off to YouTube&apos;s radio mix.
                    </p>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
    </>
  )
})
