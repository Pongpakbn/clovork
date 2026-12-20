"use client"

import { toast } from "sonner"
import { nextQueueUrl, parseYouTubeUrl, previousQueueUrl, youTubeRadioListId, youTubeRefKey, youTubeRefKeyOf, type YouTubeRef } from "@/lib/youtube"

// ── YouTube sound (IFrame Player API) ──────────────────────────────────────
// YouTube content can only be played through YouTube's own embedded player —
// a hidden iframe driven over postMessage. Like the lofi stream it's a live
// network source: offline it simply can't play.

// The link lives in settings; this module stays store- and React-free, so the
// hook layer (use-ambient-sounds) mirrors the current link in.
let youtubeUrl = ""
export function setYouTubeUrl(url: string): void {
  youtubeUrl = url
}

// The queue lives in settings too — mirrored in beside the link so track-end can walk it the way the card's Next
// button does.
let youtubeQueue: readonly string[] = []
export function setYouTubeQueue(queue: readonly string[]): void {
  youtubeQueue = queue
}

interface YTPlayer {
  playVideo(): void
  pauseVideo(): void
  setVolume(volume: number): void // 0–100
  loadVideoById(id: string): void
  loadPlaylist(options: { list: string; listType: "playlist"; index?: number }): void
  // Now-playing card support
  getPlayerState(): number // -1 unstarted, 0 ended, 1 playing, 2 paused, 3 buffering, 5 cued
  getCurrentTime(): number // seconds
  getDuration(): number // seconds
  getVideoData(): { title: string; video_id: string; author?: string }
  setShuffle?(shuffle: boolean): void
  nextVideo(): void
  previousVideo(): void
  getPlaylist(): string[] | null
  getPlaylistIndex(): number
  playVideoAt(index: number): void
  seekTo(seconds: number, allowSeekAhead: boolean): void
}
interface YTNamespace {
  Player: new (
    el: HTMLElement,
    options: {
      videoId?: string
      host?: string
      playerVars?: Record<string, string | number>
      events?: {
        onReady?: (e: { target: YTPlayer }) => void
        onStateChange?: (e: { data: number; target: YTPlayer }) => void
        onError?: (e: { data: number }) => void
      }
    },
  ) => YTPlayer
}
declare global {
  interface Window {
    YT?: YTNamespace
    onYouTubeIframeAPIReady?: () => void
  }
}

// ── Player state ────────────────────────────────────────────────────────────
// All mutable state of the YouTube sound lives here, in one place, so every
// transition is visible at a glance instead of spread over a dozen flags.

// Who decides what the player holds. One of three, never a mix — the old
// pair of flags (an override url and a radio flag) could in principle both
// be set; this can't.
//   saved    — the link saved in settings (and the ambient effect's
//              playSound() calls may reload it when it changes)
//   override — content chosen outside the settings flow (a queue entry played
//              from the now-playing card). playSound() calls must not yank
//              the player back to the saved link: a volume drag would
//              otherwise restart the saved track mid-queue.
//   radio    — an auto-generated mix (RD…) seeded from a video; nextVideo()
//              walks it and the card shows playlist controls.
type Owner = { kind: "saved" } | { kind: "override"; url: string } | { kind: "radio"; seedId: string }

const yt = {
  player: null as YTPlayer | null,
  // The embed iframe exists (and is navigating) before the API attaches to
  // it — tracked separately so repeated toggles never stack a second frame.
  iframe: null as HTMLIFrameElement | null,
  ready: false,
  // What the player currently holds (see youTubeRefKeyOf) — playSound
  // reloads only when the user actually changed the link.
  loadedRef: null as string | null,
  owner: { kind: "saved" } as Owner,
  // True while the sound is enabled; a still-loading player starts (or
  // suppresses) playback per this flag in onReady.
  wanted: false,
  // Set when the user pauses from the now-playing card (outside the settings
  // flow) so an ambient-effect re-run on an unrelated setting change doesn't
  // resurrect playback behind their back.
  userPaused: false,
  volume: 0, // 0–100
  apiPromise: null as Promise<YTNamespace> | null,
  // First key that errored during the current skip-forward lap (see
  // onError) — cleared when a track actually starts playing.
  errorSkipOrigin: null as string | null,
  // When a radio mix last failed to load. The auto-advance's radio fallback
  // goes quiet for a while after a failure instead of loop-restarting the
  // saved track (end → radio fails → restore → track ends → radio fails → …).
  radioFailAt: 0,
  // Consecutive track errors inside the currently held mix (a saved playlist
  // or a radio) within a short window — a lap of dead tracks. Reset whenever
  // a track actually plays; past a few in a row the mix itself is treated as
  // unplayable.
  mixErrorStreak: 0,
  lastMixErrorAt: 0,
  // Timestamp of the last explicit card navigation (Previous) — a backward
  // hop that deliberately lands on the radio seed must not be bounced off it
  // by ytSkipRadioSeed's wrap-around guard.
  manualNavAt: 0,
  // Last time ytSkipRadioSeed hopped past the seed (cooldown).
  seedSkipAt: 0,
  // Card toggles. repeat: a finished track plays again; shuffle: playlists/radios are shuffled (YouTube's
  // own setShuffle) and the queue's Next picks at random.
  repeat: false,
  shuffle: false,
}

// The link the player should follow when nothing else owns it: a card-chosen
// override, else the saved link. (A radio follows its own mix; for it this is
// the saved link, as before.)
const effectiveUrl = (): string => (yt.owner.kind === "override" ? yt.owner.url : youtubeUrl)
const radioOn = (): boolean => yt.owner.kind === "radio"
const overrideOf = (videoId: string): Owner => ({ kind: "override", url: `https://www.youtube.com/watch?v=${videoId}` })

// Every pending timer, by purpose. Starting one replaces any earlier timer
// of the same name, so none can leak or double-fire.
//   ended      — grace period before acting on a natural track end
//   load       — player bring-up deadline
//   radioCheck — polls whether a radio mix actually loaded
//   mixSkip    — watchdog for a mix-error skip that lands nowhere
//   align      — jumps a playlist to the video its link named
type TimerName = "ended" | "load" | "radioCheck" | "mixSkip" | "align"
const timers: Partial<Record<TimerName, ReturnType<typeof setTimeout>>> = {}
function startTimer(name: TimerName, ms: number, fn: () => void): void {
  clearTimer(name)
  timers[name] = setTimeout(() => {
    delete timers[name]
    fn()
  }, ms)
}
function clearTimer(name: TimerName): void {
  const t = timers[name]
  if (t) clearTimeout(t)
  delete timers[name]
}
// Throttled per toast title so one kind of error can't swallow another.
const lastYtErrorAt = new Map<string, number>()

function ytErrorToast(title: string, description: string): void {
  const now = Date.now()
  if (now - (lastYtErrorAt.get(title) ?? 0) <= 30_000) return
  lastYtErrorAt.set(title, now)
  toast.error(title, { description })
}

// What the IFrame player's onError codes mean to a listener.
const YT_ERROR_MESSAGES: Record<number, string> = {
  2: "The link doesn't look like a valid video.",
  5: "The player couldn't play this content.",
  100: "The video was removed or is private.",
  101: "The owner disabled embedding for this video.",
  153: "The player is misconfigured (missing referrer) — reload the page and try again.",
  150: "The owner disabled embedding for this video.",
}

// Gives up on a mix the player can't play: reports the underlying error and,
// for a radio, hands the player back to the saved link (yt.radioFailAt keeps
// the auto-advance from loop-restarting the failure). A dead saved playlist
// has nothing to fall back to — the toast is all the feedback there is.
function ytGiveUpMix(data: number | undefined, alreadyReported = false): void {
  const message =
    data === undefined
      ? "This mix can't be played right now."
      : (YT_ERROR_MESSAGES[data] ?? "This link can't be played.")
  if (!alreadyReported) ytErrorToast("YouTube sound unavailable", message)
  if (yt.owner.kind === "radio") {
    yt.radioFailAt = Date.now()
    // Don't snap back to the saved link — that read as "Next returns to the
    // very first clip". Stay on the clip the radio was seeded from (the card
    // keeps ownership via the override, so a volume drag can't reload the
    // saved link) and leave playback as it is.
    yt.owner = overrideOf(yt.owner.seedId)
  }
}

// loadPlaylist() on a radio mix YouTube doesn't have (an old or obscure clip)
// fails silently — the player just keeps its current video, so Next looked
// dead. A mix that took holds a multi-entry playlist; one that didn't doesn't.
// Slow connections load the mix late, so poll for a while before concluding it
// isn't coming — a false "no mix" must never bounce the user anywhere.
const RADIO_CHECK_EVERY_MS = 2_000
const RADIO_CHECK_FOR_MS = 14_000
function ytCheckRadioLoaded(startedAt = Date.now()): void {
  startTimer("radioCheck", RADIO_CHECK_EVERY_MS, () => {
    if (yt.owner.kind !== "radio" || !yt.player || !yt.ready) return
    let size = 0
    try {
      size = yt.player.getPlaylist()?.length ?? 0
    } catch {
      /* frame mid-reload: treat as not loaded yet */
    }
    if (size >= 2) return
    if (Date.now() - startedAt < RADIO_CHECK_FOR_MS) {
      ytCheckRadioLoaded(startedAt)
      return
    }
    const seed = yt.owner.seedId
    ytNoRadio.add(seed)
    ytNoRadioMix(seed)
  })
}

// Clips YouTube has no radio mix for — remembered so Next answers at once.
const ytNoRadio = new Set<string>()

// No recommendations to ride (YouTube has no API for them). Stay on the
// current clip — never jump back to the saved link or loop the queue — and
// say so.
function ytNoRadioMix(seed: string): void {
  ytErrorToast("No recommended videos", "YouTube has no radio mix for this clip, so there's nothing to play after it.")
  yt.owner = overrideOf(seed)
}

// A mix-error skip that produced no playback within the grace period — the
// player holds a mix it can't walk (the load failed entirely, nextVideo()
// no-oped). Give up the way an error streak would instead of stalling.
function ytMixSkippedToNowhere(): void {
  // Toggled off / card-paused since the skip — nothing to restore.
  if (!yt.wanted || yt.userPaused) return
  const state = ytState()
  if (state === 1 || state === 3) return
  ytGiveUpMix(undefined)
}

// Loads the IFrame API script once. A failed/timeout load resets the cached
// promise so the next toggle can retry.
function loadYouTubeApi(): Promise<YTNamespace> {
  if (typeof window === "undefined") return Promise.reject(new Error("no window"))
  if (window.YT?.Player) return Promise.resolve(window.YT)
  if (yt.apiPromise) return yt.apiPromise

  yt.apiPromise = new Promise<YTNamespace>((resolve, reject) => {
    const fail = (reason: string) => {
      yt.apiPromise = null
      reject(new Error(reason))
    }
    const timeout = setTimeout(() => fail("YouTube API timed out"), 15_000)
    const prev = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      prev?.()
      clearTimeout(timeout)
      if (window.YT?.Player) resolve(window.YT)
      else fail("YouTube API failed to initialise")
    }
    const script = document.createElement("script")
    script.src = "https://www.youtube.com/iframe_api"
    script.async = true
    script.onerror = () => {
      clearTimeout(timeout)
      fail("YouTube API failed to load")
    }
    document.head.appendChild(script)
  })
  return yt.apiPromise
}

// The embed URL the hidden iframe navigates to. autoplay=1 rides the frame's
// initial navigation — which carries the toggle-click's user activation into
// the cross-origin frame; a playVideo() call alone often doesn't. onReady
// still reconciles volume and the wanted play state once the API is attached.
function buildEmbedSrc(ref: YouTubeRef): string {
  const params = new URLSearchParams({
    autoplay: "1",
    enablejsapi: "1",
    // Where the embed posts its events back to; the widget script also
    // requires it before it will talk to the frame.
    origin: window.location.origin,
    playsinline: "1",
    rel: "0",
  })
  if (ref.playlistId) {
    // A playlist link that names a video starts on it: /embed/VIDEO?list=…
    // plays that video, then walks the playlist from there.
    if (ref.videoId) {
      return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(ref.videoId)}?list=${encodeURIComponent(ref.playlistId)}&${params}`
    }
    return `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(ref.playlistId)}&${params}`
  }
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(ref.videoId ?? "")}?${params}`
}

// ── Auto-advance on track end ───────────────────────────────────────────────
// The ENDED state (0) of a natural finish. Playlist and radio embeds fire it
// between their own tracks too — and then move on by themselves — so the
// advance waits out a short grace period and only fires when the player is
// STILL ended: a lone video that stopped, or a playlist that finished its
// last entry. Acting immediately here would skip every other track of a mix.
function ytHandleEnded(): void {
  startTimer("ended", 2000, () => {
    const player = yt.player
    // Toggled off / card-paused while the grace period ran — stay stopped.
    if (!player || !yt.ready || !yt.wanted || yt.userPaused) return
    // Anything (YouTube's own playlist walk, the user, a card action) moved
    // the player off ENDED in the meantime — nothing to advance.
    if (ytState() !== 0) return
    if (radioOn()) {
      // A radio mix the player stopped on — walk it on.
      player.nextVideo()
      return
    }
    if (parseYouTubeUrl(effectiveUrl())?.playlistId) {
      // A saved playlist: walk it on, and once its last entry has finished
      // move on to the queue (or start the playlist over).
      if (ytAtPlaylistEdge("end")) leaveFinishedPlaylist(player)
      else player.nextVideo()
      return
    }
    // Lone video: continue through the queue, and past its end (or with no
    // queue) hand off to the radio mix — exactly what the card's Next button
    // does. After a radio failure the mix fallback stays silent for a while:
    // an automatic restore would end again into the same failing radio.
    const next = nextQueueUrl(youtubeUrl, youtubeQueue, yt.loadedRef)
    if (next) playYouTubeUrl(next)
    else if (Date.now() - yt.radioFailAt > 60_000) startYouTubeRadio()
  })
}

// Safe read of whether the held playlist sits on its last/first entry.
function ytAtPlaylistEdge(edge: "end" | "start"): boolean {
  try {
    const list = yt.player?.getPlaylist()
    const index = yt.player?.getPlaylistIndex()
    if (!list || list.length === 0 || index === undefined || index < 0) return false
    return edge === "end" ? index >= list.length - 1 : index <= 0
  } catch {
    return false
  }
}

// A user playlist ran out: continue with the next link of [main, ...queue],
// or — nothing else to play — loop the playlist from its first entry.
function leaveFinishedPlaylist(player: YTPlayer): void {
  const next = nextQueueUrl(youtubeUrl, youtubeQueue, yt.loadedRef)
  if (next) {
    playYouTubeUrl(next)
    return
  }
  const ref = parseYouTubeUrl(effectiveUrl())
  if (ref) loadYtRef(player, ref)
}

// Builds the embed iframe and attaches the IFrame API to it — but only once
// the embed document has actually loaded. The widget script starts posting
// into the frame the moment it attaches; attaching while the frame is still
// about:blank (page origin) is what produces the "target origin does not
// match" postMessage console errors from www-widgetapi.js.
// id of the always-mounted container the player iframe lives in
export const YT_PLAYER_HOST_ID = "yt-player-host"

// Throws away a player that never came up (or a dead one) so the next
// enable builds a fresh iframe instead of finding the stuck one.
function resetYtPlayer(): void {
  clearTimer("load")
  yt.iframe?.remove()
  yt.player = null
  yt.iframe = null
  yt.ready = false
  yt.loadedRef = null
}

function ensureYtPlayer(api: YTNamespace, ref: YouTubeRef): void {
  if (yt.iframe) return

  const iframe = document.createElement("iframe")
  iframe.src = buildEmbedSrc(ref)
  iframe.allow = "autoplay" // let the toggle-click's activation reach the embed
  iframe.title = "YouTube player"
  // The permanent host (timer dashboard) is positioned over the now-playing
  // card's player slot — the iframe is visible, interactive (ads can be
  // skipped) and never re-parented, which would reload it. Without a host
  // (other pages, tests) fall back to a hidden 1px frame.
  const host = document.getElementById(YT_PLAYER_HOST_ID)
  if (host) {
    iframe.style.cssText = "display:block;width:100%;height:100%;border:0;"
  } else {
    iframe.setAttribute("aria-hidden", "true")
    iframe.tabIndex = -1
    iframe.style.cssText =
      "position:fixed;bottom:0;right:0;width:1px;height:1px;opacity:0.01;pointer-events:none;border:0;"
  }
  yt.iframe = iframe
  yt.loadedRef = youTubeRefKeyOf(ref) // the src already holds this ref

  // Covers the whole bring-up through onReady — an error page also fires
  // the iframe's `load`, so that event alone proves nothing.
  startTimer("load", 15_000, () => {
    if (yt.iframe !== iframe || yt.ready) return
    if (yt.wanted) {
      ytErrorToast("YouTube unavailable", "The player couldn't load — check your connection and try again.")
    }
    resetYtPlayer()
  })

  const onLoad = () => {
    // Firefox fires a first `load` for the frame's initial about:blank
    // document — the embed is only really in once the document is
    // cross-origin (reading .document on it throws).
    try {
      if (iframe.contentWindow?.document) return
    } catch {
      /* cross-origin → the embed document is loaded */
    }
    iframe.removeEventListener("load", onLoad)
    if (yt.player || yt.iframe !== iframe) return

    yt.player = new api.Player(iframe, {
      events: {
        onStateChange: ({ data, target }) => {
          if (yt.iframe !== iframe) return
          // A track actually playing ends the error-skip lap (see onError)
          // and proves the last mix-error skip landed somewhere.
          if (data === 1) {
            yt.errorSkipOrigin = null
            yt.mixErrorStreak = 0
            clearTimer("mixSkip")
            ytSkipRadioSeed()
          } else if (data === 0) {
            // Repeat: start the same track over right away (before a playlist moves on by itself).
            if (yt.repeat && yt.wanted && !yt.userPaused) {
              target.seekTo(0, true)
              target.playVideo()
            } else ytHandleEnded()
          }
        },
        onReady: ({ target }) => {
          if (yt.iframe !== iframe) return
          clearTimer("load")
          yt.ready = true
          target.setVolume(yt.volume)
          if (!yt.wanted) {
            target.pauseVideo()
            return
          }
          // Reconcile with what should be playing NOW — the saved link may
          // have changed (or the card navigated to a queue entry) while the
          // player was still loading.
          const current = parseYouTubeUrl(effectiveUrl())
          if (current && youTubeRefKeyOf(current) !== yt.loadedRef) loadYtRef(target, current)
          // Ended (0) needs an explicit user action to restart — an automatic
          // playVideo() here would rewind a finished track from 0:00.
          else if (!yt.userPaused && ytState() !== 0) target.playVideo()
        },
        onError: ({ data }) => {
          // Dead track inside a mix the player is walking (a saved playlist
          // or a radio): skip past it the way YouTube's own player does.
          // Killing the whole mix here — the old behavior — sent every Next
          // that crossed an embed-blocked track back to the saved song
          // (toast → radio dies → saved track replays), which read as "skip
          // loops on the same song".
          const holdsMix = radioOn() || !!yt.loadedRef?.startsWith("p:")
          if (holdsMix) {
            const now = Date.now()
            yt.mixErrorStreak = now - yt.lastMixErrorAt < 10_000 ? yt.mixErrorStreak + 1 : 1
            yt.lastMixErrorAt = now
            if (yt.mixErrorStreak > 3) {
              // Errors keep coming — the mix itself won't play. Skipping on
              // would just cycle error to error.
              yt.mixErrorStreak = 0
              ytGiveUpMix(data)
              return
            }
            yt.player?.nextVideo()
            // If the skip lands nowhere (the whole mix failed to load,
            // nextVideo no-ops), hand back to the saved link after a grace
            // period instead of stalling silently.
            startTimer("mixSkip", 8_000, ytMixSkippedToNowhere)
            return
          }
          ytErrorToast("YouTube sound unavailable", YT_ERROR_MESSAGES[data] ?? "This link can't be played.")
          // Dead card-chosen content (a queue entry, a just-saved link) must
          // not keep ownership of the player — but a dead queue entry
          // advances past itself to the next link instead of snapping back
          // to the saved song, which read as "Next loops to the same track".
          // The lap starts at the first errored key; coming full circle
          // (nothing playable ahead) falls back to the saved link. The lap
          // resets once a track actually plays (see onStateChange).
          if (yt.owner.kind === "override") {
            const origin = yt.errorSkipOrigin ?? yt.loadedRef
            yt.errorSkipOrigin = origin
            const next = nextQueueUrl(youtubeUrl, youtubeQueue, yt.loadedRef)
            if (next && youTubeRefKey(next) !== origin) {
              playYouTubeUrl(next)
              return
            }
            // Nothing ahead in the queue and the dead track is not the saved link itself (a song
            // picked from search, usually an embed-blocked music video): carry on with its own
            // radio mix instead of snapping back to the very first song.
            const deadId = yt.loadedRef?.startsWith("v:") ? yt.loadedRef.slice(2) : null
            if (deadId && yt.loadedRef !== youTubeRefKey(youtubeUrl) && Date.now() - yt.radioFailAt > 60_000) {
              yt.errorSkipOrigin = null
              // If the radio is unavailable too, stay on the dead pick rather than jump back.
              startRadioFrom(deadId)
              return
            }
            yt.errorSkipOrigin = null
            yt.owner = { kind: "saved" }
            yt.loadedRef = null
            playYouTube(yt.volume / 100)
          }
        },
      },
    })
  }
  iframe.addEventListener("load", onLoad)
  ;(host ?? document.body).appendChild(iframe)
}

// Safe player-state read — the postMessage proxy throws while the frame is
// mid-reload; callers treat that as "not ended" and let playback proceed.
function ytState(): number {
  try {
    return yt.player?.getPlayerState() ?? -1
  } catch {
    return -1
  }
}

// A playlist link that names a video (watch?v=X&list=PL…) must start on X,
// not the playlist's first entry. loadPlaylist only takes an index, and the
// link's index= may be missing or stale, so once the playlist is in, find X
// and jump to it. Polls briefly (slow connections load the list late) and
// stands down as soon as the user navigates or other content loads.
function ytAlignPlaylistStart(videoId: string, startedAt = Date.now()): void {
  startTimer("align", 500, () => {
    if (!yt.player || !yt.ready) return
    let list: string[] | null = null
    let index = -1
    let playing: string | null = null
    try {
      list = yt.player.getPlaylist()
      index = yt.player.getPlaylistIndex()
      playing = yt.player.getVideoData()?.video_id || null
    } catch {
      /* frame mid-load: try again below */
    }
    if (playing === videoId) return
    if (list && list.length > 0) {
      const at = list.indexOf(videoId)
      // Not in the list (removed, or past the part YouTube hands the embed):
      // leave the playlist where it started rather than guess.
      if (at >= 0 && at !== index) yt.player.playVideoAt(at)
      return
    }
    if (Date.now() - startedAt < 10_000) ytAlignPlaylistStart(videoId, startedAt)
  })
}

function loadYtRef(player: YTPlayer, ref: YouTubeRef): void {
  // Fresh content, fresh error lap — a streak accumulated by the previous
  // track or mix must not push the new one over the give-up threshold.
  yt.mixErrorStreak = 0
  clearTimer("align")
  // loadVideoById/loadPlaylist both start playback — no separate play needed
  if (ref.playlistId) {
    yt.loadedRef = youTubeRefKeyOf(ref)
    player.loadPlaylist({ list: ref.playlistId, listType: "playlist", ...(ref.index !== undefined ? { index: ref.index } : {}) })
    applyShuffle(player)
    if (ref.videoId) ytAlignPlaylistStart(ref.videoId)
  } else if (ref.videoId) {
    yt.loadedRef = `v:${ref.videoId}`
    player.loadVideoById(ref.videoId)
  }
}

export function playYouTube(volume: number): void {
  const ref = parseYouTubeUrl(youtubeUrl)
  if (!ref) {
    ytErrorToast("No YouTube link set", "Paste a YouTube link in the sound mixer, then toggle it again.")
    return
  }
  yt.volume = Math.round(volume * 100)
  yt.wanted = true
  // A save while card-paused auto-plays the new link — the pause belonged to
  // the old track. Only on a genuine settings-driven switch, though: while
  // the card navigates a queue or a radio mix, the loaded ref is
  // deliberately not the saved link, and clearing the flag on that mismatch
  // would resurrect playback on unrelated setting changes (the exact bug
  // yt.userPaused exists for).
  const refChanged = youTubeRefKeyOf(ref) !== yt.loadedRef
  const settingsOwnsPlayer = yt.owner.kind === "saved"
  if (refChanged && settingsOwnsPlayer) yt.userPaused = false

  if (yt.player && yt.ready) {
    yt.player.setVolume(yt.volume)
    if (refChanged && settingsOwnsPlayer) {
      loadYtRef(yt.player, ref)
    } else if (!yt.userPaused && ytState() !== 0) {
      // Same content: a card-paused player stays paused, and a naturally
      // ENDED track stays ended — unrelated setting changes (e.g. a volume
      // drag) must never rewind a finished track to 0:00. Playback resumes
      // via the card's play button or a sound re-toggle (stopSound clears
      // the flags).
      yt.player.playVideo()
    }
    return
  }

  // Not ready yet: build the frame for what should actually play (the
  // card's queue entry, if it navigated while we were loading) — onReady
  // applies volume and the wanted play state, and reconciles the ref if the
  // wanted content changed in the meantime.
  const bootstrapRef = (yt.owner.kind === "override" ? parseYouTubeUrl(yt.owner.url) : null) ?? ref
  loadYouTubeApi()
    .then((api) => {
      ensureYtPlayer(api, bootstrapRef)
    })
    .catch((e) => {
      console.warn("[audio] YouTube player unavailable:", e)
      ytErrorToast("YouTube unavailable", "The player couldn't load — check your connection and try again.")
    })
}

// ── Now-playing card support ────────────────────────────────────────────────
// Plain getters/controls for the mini player card. this module stays React- and
// store-free (see the note at the top), so the card pulls
// state on a short interval instead of subscribing.

export interface YouTubePlayerInfo {
  playing: boolean // playing or buffering
  buffering?: boolean // buffering only: time is not advancing
  currentTime: number // seconds
  duration: number // seconds; 0 until the player reports it (live streams: always 0)
  title: string // empty when nothing is loaded (e.g. right after an embed error)
  videoId: string | null // the ACTUAL current track (advances on playlists)
  isPlaylist: boolean // the player holds a playlist or radio mix — "next" walks it
  author?: string // channel / artist name, when the player reports one
  loadedRefKey: string | null // what the player holds (see youTubeRefKeyOf) — the queue position
}

export function getYouTubePlayerInfo(): YouTubePlayerInfo | null {
  if (!yt.player || !yt.ready) return null
  try {
    const state = yt.player.getPlayerState()
    let title = ""
    let author = ""
    let videoId: string | null = null
    try {
      const data = yt.player.getVideoData()
      title = data.title
      author = data.author ?? ""
      videoId = data.video_id || null
    } catch {
      /* between tracks / nothing loaded yet */
    }
    return {
      playing: state === 1 || state === 3,
      buffering: state === 3,
      currentTime: yt.player.getCurrentTime() || 0,
      duration: yt.player.getDuration() || 0,
      title,
      author,
      videoId,
      isPlaylist: radioOn() || !!parseYouTubeUrl(effectiveUrl())?.playlistId,
      loadedRefKey: yt.loadedRef,
    }
  } catch {
    return null
  }
}

// Live loaded-ref key — the card's Next uses this instead of its polled
// snapshot, which can be up to one poll interval stale and make two quick
// presses compute the same "next" twice (the track repeats instead of
// advancing).
export function youTubeLoadedRefKey(): string | null {
  return yt.loadedRef
}

export function toggleYouTubePlayback(): void {
  if (!yt.player || !yt.ready) return
  let state = -1
  try {
    state = yt.player.getPlayerState()
  } catch {
    return
  }
  if (state === 1 || state === 3) {
    yt.wanted = false
    yt.userPaused = true
    yt.player.pauseVideo()
  } else {
    yt.wanted = true
    yt.userPaused = false
    // Ended (0): playVideo alone can stall — restart the track explicitly
    if (state === 0) yt.player.seekTo(0, true)
    yt.player.playVideo()
  }
}

export function seekYouTubeTo(seconds: number): void {
  if (!yt.player || !yt.ready) return
  yt.player.seekTo(seconds, true)
}

// Restarts the currently loaded track from the top — the lone-single-video
// fallback for the card's Previous. An ENDED player needs an explicit play
// after the seek or it stays stopped; a user-paused one keeps its pause
// (the restart lands at 0:00 and play resumes from there).
export function restartYouTubeTrack(): void {
  if (!yt.player || !yt.ready) return
  yt.player.seekTo(0, true)
  if (ytState() === 0) yt.player.playVideo()
}

// Advances whatever playlist the player currently holds (a saved playlist or
// a radio mix). A lone single video has nothing to advance to — the card
// only calls this when info.isPlaylist, and falls back to queue/radio
// navigation otherwise.
export function nextYouTubeTrack(): boolean {
  if (!yt.player || !yt.ready) return false
  clearTimer("align")
  // nextVideo() does nothing on a saved playlist's last entry — leave it for
  // the queue (or restart it) the way a natural finish does. A radio mix
  // keeps walking inside itself.
  if (!radioOn() && ytAtPlaylistEdge("end")) leaveFinishedPlaylist(yt.player)
  else yt.player.nextVideo()
  return true
}

// Steps back through whatever playlist the player currently holds. Marks the
// moment so ytSkipRadioSeed stands down — landing back on the seed song was
// the point of the press, not a wrap-around bug to bounce off.
export function previousYouTubeTrack(): boolean {
  if (!yt.player || !yt.ready) return false
  clearTimer("align")
  yt.manualNavAt = Date.now()
  // First entry of a saved playlist: step back out into the queue.
  if (!radioOn() && ytAtPlaylistEdge("start")) {
    const prev = previousQueueUrl(youtubeUrl, youtubeQueue, yt.loadedRef)
    if (prev) {
      playYouTubeUrl(prev)
      return true
    }
  }
  try {
    yt.player.previousVideo()
  } catch {
    return false
  }
  return true
}

/**
 * Play a specific link through the existing player — how the card advances
 * its queue and how a fresh save swaps tracks. Marks the content as chosen
 * outside the settings flow so ambient-effect re-runs (a volume drag, a rain
 * toggle) don't yank playback back to the saved link mid-track. Returns
 * false only for a non-YouTube URL; a still-loading player bootstraps for it
 * and starts once ready.
 */
export function playYouTubeUrl(url: string, volume?: number): boolean {
  const ref = parseYouTubeUrl(url)
  if (!ref) return false
  // A player that never played still holds volume 0 — callers starting from silence (a search hit
  // while the sound was off) pass the real level, 0–1.
  if (volume !== undefined) yt.volume = Math.round(volume * 100)
  yt.owner = { kind: "override", url }
  yt.wanted = true
  yt.userPaused = false
  if (yt.player && yt.ready) {
    yt.player.setVolume(yt.volume)
    if (youTubeRefKeyOf(ref) !== yt.loadedRef) loadYtRef(yt.player, ref)
    // Same track but ended: playVideo alone can stall — restart explicitly
    else if (ytState() === 0) yt.player.seekTo(0, true)
    else yt.player.playVideo()
    return true
  }
  loadYouTubeApi()
    .then((api) => ensureYtPlayer(api, ref))
    .catch((e) => {
      console.warn("[audio] YouTube player unavailable:", e)
      ytErrorToast("YouTube unavailable", "The player couldn't load — check your connection and try again.")
    })
  return true
}

// The radio mix's entry #1 is the seed video itself, and the embed only gets
// a truncated slice of the mix that wraps around on nextVideo() — both land
// back on the seed song, which read as "Next replays my song". When the mix
// starts (or wraps) onto the seed, hop past it — unless the user navigated
// there on purpose (Previous), which stands the skip down briefly. The
// cooldown keeps a degenerate seed-only mix from spinning nextVideo() in a
// tight loop.
function ytSkipRadioSeed(): void {
  if (yt.owner.kind !== "radio" || !yt.player || !yt.ready) return
  const seedId = yt.owner.seedId
  let playing: string | null = null
  try {
    playing = yt.player.getVideoData()?.video_id || null
  } catch {
    return
  }
  if (playing !== seedId) return
  // A Previous that deliberately lands on the seed was the user's choice —
  // bouncing off it would read as "Previous doesn't work".
  if (Date.now() - yt.manualNavAt < 5_000) return
  const now = Date.now()
  if (now - yt.seedSkipAt < 10_000) return
  yt.seedSkipAt = now
  yt.player.nextVideo()
}

/**
 * Start the auto-generated radio mix seeded from the currently loaded video
 * (what YouTube's own autoplay rides). The player loads it as a playlist, so
 * nextVideo() then walks the mix. Starts past the seed (index 1) and
 * ytSkipRadioSeed covers the wrap-around. Returns false when there is no
 * ready player or nothing loaded to seed from.
 */
export function startYouTubeRadio(): boolean {
  if (!yt.player || !yt.ready) return false
  clearTimer("align")
  let videoId: string | null = null
  try {
    videoId = yt.player.getVideoData()?.video_id || null
  } catch {
    return false
  }
  if (!videoId) return false
  return startRadioFrom(videoId)
}

// The radio mix seeded from a given video — also what a dead (embed-blocked) off-list pick falls
// back to, since its own player no longer holds a usable video to read the seed from.
function startRadioFrom(videoId: string): boolean {
  if (!yt.player || !yt.ready) return false
  if (ytNoRadio.has(videoId)) {
    ytNoRadioMix(videoId)
    return false
  }
  try {
    // Like loadVideoById, loadPlaylist starts playback on its own. index: 1
    // skips the mix's first entry — the seed video itself, which would read
    // as "Next replayed my song".
    yt.player.loadPlaylist({ list: youTubeRadioListId(videoId), listType: "playlist", index: 1 })
    applyShuffle(yt.player)
  } catch {
    return false
  }
  yt.owner = { kind: "radio", seedId: videoId }
  yt.wanted = true
  yt.userPaused = false
  // The mix seeds from this video — record it so a settings-driven switch
  // doesn't see a ref mismatch and reload the saved link mid-mix.
  yt.loadedRef = `v:${videoId}`
  ytCheckRadioLoaded()
  return true
}

// Mute (sound still enabled): pause but keep queue/radio position and a
// card pause, so unmuting resumes the same track instead of the saved link.
export function suspendYouTube(): void {
  yt.wanted = false
  clearTimer("ended")
  clearTimer("mixSkip")
  try {
    if (yt.player && yt.ready) yt.player.pauseVideo()
  } catch {
    /* frame mid-reload — onReady honours yt.wanted */
  }
}

// A saved link played from the settings flow: drops any card-chosen
// override/radio/pause so the saved link owns the player again.
export function playSavedYouTube(volume: number): void {
  yt.owner = { kind: "saved" }
  yt.userPaused = false
  playYouTube(volume)
}

// The sound toggled off in the mixer.
export function stopYouTube(): void {
  yt.wanted = false
  clearTimer("align")
  // A pending track-end advance belongs to the playback being stopped.
  clearTimer("ended")
  // So does a pending mix-error restore.
  clearTimer("mixSkip")
  // A sound re-toggle is an explicit "play again" — clear any card pause
  // and forget queue/radio navigation, so the next enable starts from the
  // saved link again.
  yt.userPaused = false
  // A radio records its seed as the loaded ref, and the seed is usually the
  // saved video itself — left as is, the next enable would see "same
  // content" and resume the mix instead of starting the saved link. Forget
  // it so the saved link reloads. (An override already holds a different
  // ref, so it reloads on its own.)
  if (yt.owner.kind === "radio") yt.loadedRef = null
  yt.owner = { kind: "saved" }
  // Pause but keep the player — recreating the iframe takes seconds, so a
  // re-toggle should resume instantly. A not-yet-ready player needs nothing:
  // onReady checks yt.wanted before starting.
  // A track that had already ENDED keeps its loaded ref forgotten, though —
  // otherwise the next enable takes the "same content" path and the
  // ended-guard skips playVideo, leaving the re-toggle silent.
  const ended = ytState() === 0
  if (ended) yt.loadedRef = null
  if (yt.player && yt.ready) yt.player.pauseVideo()
}

export function setYouTubeVolume(volume: number): void {
  // A player still loading gets the value in playYouTube/onReady instead
  if (yt.player && yt.ready) yt.player.setVolume(Math.round(volume * 100))
}

// Best effort: YouTube only honours setShuffle on a loaded playlist/radio; a lone video ignores it.
function applyShuffle(player: YTPlayer): void {
  if (!yt.shuffle) return
  try {
    player.setShuffle?.(true)
  } catch {
    /* frame mid-load */
  }
}

export function setYouTubeRepeat(on: boolean): void {
  yt.repeat = on
}

export function setYouTubeShuffle(on: boolean): void {
  yt.shuffle = on
  if (!yt.player || !yt.ready) return
  try {
    yt.player.setShuffle?.(on)
  } catch {
    /* frame mid-load */
  }
}
