"use client"

import { createPortal } from "react-dom"
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { AnimatePresence, motion, useDragControls, useMotionValue, useTransform } from "framer-motion"
import { Maximize2, Mic2, Minimize2, Music, Palette, Pause, Play, Search, SkipBack, SkipForward, Volume1, Volume2, VolumeX } from "lucide-react"
import { toast } from "sonner"
import { useSettings } from "@/hooks/use-settings"
import { useYouTubeMediaSession } from "@/hooks/use-media-session"
import {
  getYouTubePlayerInfo,
  nextYouTubeTrack,
  playSavedYouTube,
  playYouTubeUrl,
  setYouTubeUrl,
  previousYouTubeTrack,
  restartYouTubeTrack,
  seekYouTubeTo,
  startYouTubeRadio,
  toggleYouTubePlayback,
  youTubeLoadedRefKey,
  type YouTubePlayerInfo,
  setYouTubeRepeat,
  setYouTubeShuffle,
} from "@/lib/audio"
import { nextQueueUrl, parseYouTubeUrl, randomQueueUrl, previousQueueUrl, youTubeRefKey, youTubeThumbnailUrl } from "@/lib/youtube"
import { splitClock } from "@/lib/utils"
import { useMinWidth } from "@/hooks/use-min-width"
import { useDockSlot } from "@/lib/dock-slot-store"
import { DockPlayer } from "@/components/timer/dock-player"
import { YT_PLAYER_HOST_ID } from "@/lib/audio"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { CoverLyrics, LyricsPanel, SKIN_LABELS, SongIsland, type LyricClock } from "@/components/timer/player-skins"
import { SearchDialog } from "@/components/timer/search-dialog"
import { PLAYER_SKINS } from "@/lib/store/types"
import { setYouTubeSearchOpen, useYouTubeSearchOpen } from "@/lib/search-dialog-store"

const clock = (totalSeconds: number) => splitClock(Math.max(0, Math.floor(totalSeconds))).join(":")

/**
 * Mini "now playing" card for the YouTube sound, parked in the top-left
 * corner (fixed top-8 left-8 z-30). Shows the cover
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
  // Session-only toggles (the player module resets them with the page).
  const [shuffle, setShuffle] = useState(false)
  const [repeat, setRepeat] = useState(false)
  // When the snapshot was polled (performance.now()), so lyrics can extrapolate between polls.
  const [infoAt, setInfoAt] = useState(0)
  // While the user drags the seek bar the 500ms poll must not fight the thumb
  const [scrub, setScrub] = useState<number | null>(null)
  // A committed seek holds the thumb at its target until a poll confirms the
  // player actually landed there — clearing immediately would flash the thumb
  // back to the pre-seek position for up to one poll interval.
  const [seekHold, setSeekHold] = useState<number | null>(null)
  // The YouTube search dialog (opened from the search button on the card).
  const searchOpen = useYouTubeSearchOpen()
  const setSearchOpen = setYouTubeSearchOpen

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
    // Last snapshot handed to React, and when. A poll only re-renders the card when something it
    // shows changed (the whole second, play state, track...) or the time drifted from where the
    // last snapshot would have counted to (a seek). Playing, that is about once a second instead
    // of every poll; paused, never. The lyrics count on by themselves in between.
    let shown: YouTubePlayerInfo | null = null
    let shownAt = 0
    const tick = () => {
      const snapshot = getYouTubePlayerInfo()
      const at = performance.now()
      const expected = shown ? shown.currentTime + (shown.playing && !shown.buffering ? (at - shownAt) / 1000 : 0) : 0
      const changed =
        shown === null || snapshot === null
          ? shown !== snapshot
          : snapshot.playing !== shown.playing ||
          snapshot.buffering !== shown.buffering ||
          Math.floor(snapshot.currentTime) !== Math.floor(shown.currentTime) ||
          Math.abs(snapshot.currentTime - expected) > 1 ||
          snapshot.duration !== shown.duration ||
          snapshot.title !== shown.title ||
          snapshot.videoId !== shown.videoId ||
          snapshot.isPlaylist !== shown.isPlaylist ||
          snapshot.loadedRefKey !== shown.loadedRefKey
      if (changed) {
        shown = snapshot
        shownAt = at
        setInfo(snapshot)
        setInfoAt(at)
      }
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
  // Folded Cover: one compact row, the video hidden (audio keeps playing).
  const collapsed = cover && !!s.playerCollapsed
  // Resizable Cover: drag the bottom-right corner; the height follows the width.
  // The width is a motion value, so dragging it never re-renders the card (React state per
  // pointermove made the resize stutter).
  const widthMV = useMotionValue(s.playerWidth ?? 640)
  const minHeightMV = useTransform(widthMV, w => `min(max(${Math.round((w * 9) / 16)}px, 18rem), calc(100dvh - 4rem))`)
  const resizeRef = useRef<{ x: number; w: number } | null>(null)
  // While the corner is dragged the live iframe is hidden (resizing a cross-origin player every
  // frame is what stutters) and the thumbnail stands in; the video returns on release.
  const [resizing, setResizing] = useState(false)
  // Restarts the player-pinning loop below after something may have moved the card.
  const wakePinRef = useRef<() => void>(() => {})
  const resizingRef = useRef(false)
  useEffect(() => {
    if (!resizeRef.current) widthMV.set(s.playerWidth ?? 640)
  }, [s.playerWidth, widthMV])
  const clampWidth = (w: number) => Math.round(Math.min(960, Math.max(416, w)))
  const hideVideo = skin === "island" || skin === "dock" || collapsed
  const dockSlot = useDockSlot()
  const cycleSkin = () => s.setPlayerSkin(PLAYER_SKINS[(PLAYER_SKINS.indexOf(skin) + 1) % PLAYER_SKINS.length])
  const position = scrub ?? seekHold ?? (info ? Math.floor(info.currentTime) : 0)
  // Lyrics use the unrounded time and keep counting between polls; a drag or a pending seek pins it.
  const lyricClock = useMemo<LyricClock>(() => ({
    time: scrub ?? seekHold ?? info?.currentTime ?? 0,
    at: infoAt,
    // Buffering does not count: the time is stalled, and counting on would run the lyrics ahead.
    playing: !!info?.playing && !info.buffering && scrub === null && seekHold === null,
  }), [scrub, seekHold, info, infoAt])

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
  // The frame loop only runs while the card is moving: it stops once the slot
  // has held still for 600ms and is woken by drags, resizes, layout
  // changes and window resizes. Left running, it read layout on every display
  // frame for as long as music played.
  useEffect(() => {
    if (!visible || hideVideo) return
    const host = document.getElementById(YT_PLAYER_HOST_ID)
    if (!host) return
    let raf = 0
    let last = ""
    let movedAt = performance.now()
    const wake = () => {
      movedAt = performance.now()
      if (!raf) raf = requestAnimationFrame(sync)
    }
    const sync = () => {
      raf = 0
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
        if (resizingRef.current) css = `visibility:hidden;${css}`
        // Only touch the style when the slot actually moved — a write per
        // frame forces a style recalc for as long as the music plays.
        if (css !== last) {
          host.style.cssText = css
          last = css
          movedAt = performance.now()
        }
      }
      if (performance.now() - movedAt < 600) raf = requestAnimationFrame(sync)
    }
    wakePinRef.current = wake
    const unsubs = [x.on("change", wake), y.on("change", wake), widthMV.on("change", wake)]
    const ro = new ResizeObserver(wake)
    if (slotRef.current) ro.observe(slotRef.current)
    if (cardRef.current) ro.observe(cardRef.current)
    window.addEventListener("resize", wake)
    window.addEventListener("scroll", wake, true)
    sync()
    return () => {
      cancelAnimationFrame(raf)
      unsubs.forEach(u => u())
      ro.disconnect()
      window.removeEventListener("resize", wake)
      window.removeEventListener("scroll", wake, true)
      wakePinRef.current = () => {}
      host.style.display = "none"
    }
  }, [visible, hideVideo, cover, x, y, widthMV])

  const toggleShuffle = () => {
    setYouTubeShuffle(!shuffle)
    setShuffle(!shuffle)
  }
  const toggleRepeat = () => {
    setYouTubeRepeat(!repeat)
    setRepeat(!repeat)
  }

  const handleNext = () => {
    if (info?.isPlaylist) {
      nextYouTubeTrack()
      return
    }
    // The live loaded key, not the polled snapshot — a snapshot up to one
    // poll interval stale made two quick presses compute the same next
    // entry twice (the track repeated instead of advancing).
    const currentKey = youTubeLoadedRefKey() ?? info?.loadedRefKey ?? null
    const next = shuffle
      ? randomQueueUrl(s.youtubeUrl ?? null, s.youtubeQueue ?? [], currentKey)
      : nextQueueUrl(s.youtubeUrl ?? null, s.youtubeQueue ?? [], currentKey)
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
  const addToQueue = (link: string) => {
    const trimmed = link.trim()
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
    toast.success("Added to queue")
  }

  // A search hit works from a cold start: with no main link yet it becomes the main link (the card
  // appears), with the sound off it switches the sound on first. Otherwise it plays like a queue
  // entry chosen on the card.
  const playFromSearch = (id: string) => {
    const url = `https://www.youtube.com/watch?v=${id}`
    const volume = ((s.youtubeVolume ?? 50) / 100) * ((s.masterVolume ?? 100) / 100)
    const hasMain = !!parseYouTubeUrl(s.youtubeUrl ?? "")
    if (!hasMain) {
      setYouTubeUrl(url)
      s.setYouTubeUrl(url)
    }
    if (!s.youtubeEnabled) s.toggleSound("youtube")
    if (muted) {
      toast("Sound is muted", { description: "Unmute to hear it." })
      return
    }
    if (hasMain) playYouTubeUrl(url, volume)
    else playSavedYouTube(volume)
  }

  const addFromSearch = (id: string) => {
    const url = `https://www.youtube.com/watch?v=${id}`
    // Nothing is playing and no main link exists: the first pick becomes the main link.
    if (!parseYouTubeUrl(s.youtubeUrl ?? "")) {
      setYouTubeUrl(url)
      s.setYouTubeUrl(url)
      toast.success("Set as the main track")
      return
    }
    addToQueue(url)
  }

  const toolbarEl = (
    <>
      <Button
        variant="ghost"
        size="icon"
        className="h-7 w-7 shrink-0"
        aria-label="Search YouTube"
        title="Search YouTube"
        onClick={() => setSearchOpen(true)}
        onPointerDown={e => e.stopPropagation()}
        onDoubleClick={e => e.stopPropagation()}
      >
        <Search className="h-4 w-4" />
      </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 shrink-0"
              aria-label={`Style: ${SKIN_LABELS[skin]} (click to change)`}
              title={`Style: ${SKIN_LABELS[skin]}`}
              onClick={cycleSkin}
              onPointerDown={e => e.stopPropagation()}
              onDoubleClick={e => e.stopPropagation()}
            >
              <Palette className="h-4 w-4" />
            </Button>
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
            {cover && (
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 shrink-0"
                aria-label="Minimize player"
                title="Minimize"
                onClick={() => s.setPlayerCollapsed(true)}
                onPointerDown={e => e.stopPropagation()}
                onDoubleClick={e => e.stopPropagation()}
              >
                <Minimize2 className="h-4 w-4" />
              </Button>
            )}
    </>
  )

  const volume = s.youtubeVolume ?? 50
  const lastVolumeRef = useRef(50)
  const VolIcon = volume <= 0 ? VolumeX : volume < 50 ? Volume1 : Volume2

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
      <div className={`flex items-center ${cover ? "relative justify-center gap-6 pt-1" : "gap-1"}`}>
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
        {cover && (
          <div className="absolute left-0 top-1/2 flex w-24 -translate-y-1/2 items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 shrink-0 text-white"
              aria-label={volume <= 0 ? "Unmute" : "Mute"}
              title={volume <= 0 ? "Unmute" : "Mute"}
              onClick={() => {
                if (volume > 0) {
                  lastVolumeRef.current = volume
                  s.setSoundVolume("youtube", 0)
                } else s.setSoundVolume("youtube", lastVolumeRef.current || 50)
              }}
            >
              <VolIcon className="h-4 w-4" />
            </Button>
            <Slider
              value={[volume]}
              max={100}
              step={5}
              onValueChange={v => s.setSoundVolume("youtube", v[0])}
              aria-label="Volume"
            />
          </div>
        )}
      </div>
    </div>
  )

  return (
    <>
      <SearchDialog
        open={searchOpen}
        onOpenChange={setSearchOpen}
        onPlay={playFromSearch}
        onAdd={addFromSearch}
        muted={muted}
      />
      {visible && skin === "island" && (
        <SongIsland
          title={info?.title ?? ""}
          cover={info?.videoId ? youTubeThumbnailUrl(info.videoId) : null}
          playing={!!info?.playing}
          progress={0}
          duration={duration}
          position={position}
          clock={lyricClock}
          disabled={loading || broken}
          onPrevious={handlePrevious}
          onToggle={() => toggleYouTubePlayback()}
          onNext={handleNext}
          onSeek={t => {
            seekYouTubeTo(t)
            seekAtRef.current = Date.now()
            setSeekHold(t)
          }}
          onSearch={() => setSearchOpen(true)}
          onStyle={cycleSkin}
          volume={s.youtubeVolume ?? 50}
          onVolume={v => s.setSoundVolume("youtube", v)}
          lyricsOnly={!!s.playerLyricsOnly}
          onLyricsOnly={s.setPlayerLyricsOnly}
          styleLabel={SKIN_LABELS[skin]}
        />
      )}
      {skin === "dock" && dockSlot &&
        createPortal(
          <DockPlayer
            title={visible ? (info?.title ?? "") : ""}
            author={visible ? info?.author : undefined}
            shuffle={shuffle}
            repeat={repeat}
            onShuffle={toggleShuffle}
            onRepeat={toggleRepeat}
            cover={visible && info?.videoId ? youTubeThumbnailUrl(info.videoId) : null}
            playing={visible && !!info?.playing}
            duration={visible ? duration : 0}
            position={visible ? position : 0}
            disabled={!visible || loading || broken}
            onPrevious={handlePrevious}
            onToggle={() => toggleYouTubePlayback()}
            onNext={handleNext}
            onSeek={t => {
              seekYouTubeTo(t)
              seekAtRef.current = Date.now()
              setSeekHold(t)
            }}
            onStyle={cycleSkin}
            styleLabel={SKIN_LABELS[skin]}
            volume={s.youtubeVolume ?? 50}
            onVolume={v => s.setSoundVolume("youtube", v)}
            idleHint={visible ? undefined : muted ? "Sound is muted" : "Nothing playing — press the music button to search"}
          />,
          dockSlot,
        )}
    <AnimatePresence>
      {visible && skin === "spotify" && (
        <motion.div
          key="now-playing"
          ref={cardRef}
          drag={wide}
          dragListener={false}
          dragControls={dragControls}
          dragMomentum={false}
          // minHeight: 0 when folded: framer-motion keeps a removed MotionValue style inline, so the
          // open card's video height would otherwise stay on the folded row.
          style={wide ? (cover ? (collapsed ? { x, y, width: 352, minHeight: 0 } : { x, y, width: widthMV, minHeight: minHeightMV }) : { x, y }) : undefined}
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
            cover ? `z-[45] flex flex-col text-white ${collapsed ? "bg-black/35 backdrop-blur-2xl" : ""}` : "z-30 border border-white/10 bg-background/35 backdrop-blur-2xl"
          } ${wide ? `left-8 top-8 ${cover ? "" : "w-64"}` : "inset-x-3 bottom-3 mx-auto max-w-sm"}`}
        >
          {collapsed ? (
            <div
              className={`flex select-none items-center gap-3 p-3 ${wide ? "cursor-grab touch-none active:cursor-grabbing" : ""}`}
              onPointerDown={e => wide && dragControls.start(e)}
              onDoubleClick={() => {
                x.set(0)
                y.set(0)
                s.setNowPlayingPos(0, 0)
              }}
              title={wide ? "Drag to move · double-click to reset" : undefined}
            >
              {info?.videoId ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={youTubeThumbnailUrl(info.videoId)} alt="" className="h-10 w-10 shrink-0 rounded-md object-cover" draggable={false} />
              ) : (
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-muted/50"><Music className="h-4 w-4" /></div>
              )}
              <p className="min-w-0 flex-1 truncate text-sm font-semibold" title={info?.title || undefined}>
                {broken ? "Can't play this link" : info?.title || "Loading…"}
              </p>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0 text-white"
                disabled={loading || broken}
                onClick={() => toggleYouTubePlayback()}
                onPointerDown={e => e.stopPropagation()}
                onDoubleClick={e => e.stopPropagation()}
                aria-label={info?.playing ? "Pause" : "Play"}
              >
                {info?.playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0 text-white"
                onClick={() => s.setPlayerCollapsed(false)}
                onPointerDown={e => e.stopPropagation()}
                onDoubleClick={e => e.stopPropagation()}
                aria-label="Expand player"
                title="Expand"
              >
                <Maximize2 className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <>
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
                className={cover ? "pointer-events-none absolute inset-0 overflow-hidden rounded-2xl" : "mx-3 mb-2 h-50 rounded-lg bg-muted/50"}
                aria-hidden
              >
                {resizing && info?.videoId && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={youTubeThumbnailUrl(info.videoId)} alt="" className="h-full w-full bg-black object-cover" draggable={false} />
                )}
              </div>
            )}
            {cover && <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/55 via-black/0 to-black/90" aria-hidden />}
            {cover ? (
              <div className="relative flex min-h-48 flex-1 items-end px-4 pb-3">
                <CoverLyrics title={info?.title ?? ""} duration={duration} position={position} clock={lyricClock} />
              </div>
            ) : (
              s.playerLyrics && <LyricsPanel title={info?.title ?? ""} duration={duration} position={position} clock={lyricClock} />
            )}

            {controlsEl}
            </>
          )}
          {cover && !collapsed && wide && (
            <div
              role="separator"
              aria-label="Resize player"
              title="Drag to resize · double-click to reset"
              className="absolute right-0 bottom-0 z-20 flex size-6 cursor-nwse-resize touch-none items-end justify-end p-1.5 text-white/60 hover:text-white"
              onPointerDown={e => {
                e.stopPropagation()
                e.currentTarget.setPointerCapture(e.pointerId)
                resizeRef.current = { x: e.clientX, w: widthMV.get() }
                resizingRef.current = true
                setResizing(true)
                wakePinRef.current()
              }}
              onPointerMove={e => {
                const r = resizeRef.current
                if (r) widthMV.set(clampWidth(r.w + e.clientX - r.x))
              }}
              onPointerUp={() => {
                if (resizeRef.current) s.setPlayerWidth(Math.round(widthMV.get()))
                resizeRef.current = null
                resizingRef.current = false
                setResizing(false)
                wakePinRef.current()
                requestAnimationFrame(commitPos)
              }}
              onPointerCancel={() => {
                resizeRef.current = null
                resizingRef.current = false
                setResizing(false)
                wakePinRef.current()
                widthMV.set(s.playerWidth ?? 640)
              }}
              onDoubleClick={e => {
                e.stopPropagation()
                s.setPlayerWidth(640)
              }}
            >
              <svg viewBox="0 0 10 10" className="size-2.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden>
                <path d="M9 3 3 9M9 7 7 9" />
              </svg>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
    </>
  )
})
