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
  getVideoData(): { title: string; video_id: string }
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

let ytPlayer: YTPlayer | null = null
// The embed iframe exists (and is navigating) before the API attaches to it —
// tracked separately so repeated toggles never stack a second frame.
let ytIframe: HTMLIFrameElement | null = null
let ytPlayerReady = false
// What the player currently holds ("v:ID" / "p:ID") — playSound reloads only
// when the user actually changed the link.
let ytLoadedRef: string | null = null
// True while the sound is enabled but playback hasn't started yet (player
// still loading); onReady starts (or suppresses) playback per this flag.
let ytPlayWanted = false
// Set when the user pauses from the now-playing card (outside the settings
// flow) so an ambient-effect re-run on an unrelated setting change doesn't
// resurrect playback behind their back.
let ytUserPaused = false
// Content chosen outside the settings flow — a queue entry played from the
// now-playing card. While set, the ambient effect's playSound() calls must
// not yank the player back to the saved link (a volume drag would otherwise
// restart the saved track mid-queue). Cleared when the sound is stopped.
let ytOverrideUrl: string | null = null
// True once the player was pointed at an auto-generated radio mix (RD…) —
// nextVideo() then walks the mix, and the card shows playlist controls.
let ytRadioActive = false
// First key that errored during the current skip-forward lap (see onError) —
// cleared when a track actually starts playing.
let ytErrorSkipOrigin: string | null = null
// When a radio mix last failed to load. The auto-advance's radio fallback
// goes quiet for a while after a failure instead of loop-restarting the
// saved track (end → radio fails → restore → track ends → radio fails → …).
let ytRadioFailAt = 0
// Consecutive track errors inside the currently held mix (a saved playlist
// or a radio) within a short window — a lap of dead tracks. Reset whenever
// a track actually plays; past a few in a row the mix itself is treated as
// unplayable and the player hands back to the saved link.
let ytMixErrorStreak = 0
let ytLastMixErrorAt = 0
// Watchdog for a mix-error skip that lands nowhere (the whole mix failed to
// load — nextVideo() no-ops): hands back to the saved link instead of
// stalling silently. Cleared the moment anything plays.
let ytMixSkipWatchdog: ReturnType<typeof setTimeout> | null = null
// Timestamp of the last explicit card navigation (Previous) — a backward hop
// that deliberately lands on the radio seed must not be bounced off it by
// ytSkipRadioSeed's wrap-around guard.
let ytManualNavAt = 0
let ytWantedVolume = 0
let ytApiPromise: Promise<YTNamespace> | null = null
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
// for a radio, hands the player back to the saved link (ytRadioFailAt keeps
// the auto-advance from loop-restarting the failure). A dead saved playlist
// has nothing to fall back to — the toast is all the feedback there is.
function ytGiveUpMix(data: number | undefined, alreadyReported = false): void {
  const message =
    data === undefined
      ? "This mix can't be played right now."
      : (YT_ERROR_MESSAGES[data] ?? "This link can't be played.")
  if (!alreadyReported) ytErrorToast("YouTube sound unavailable", message)
  if (ytRadioActive) {
    ytRadioFailAt = Date.now()
    ytRadioActive = false
    // Don't snap back to the saved link — that read as "Next returns to the
    // very first clip". Stay on the clip the radio was seeded from (the card
    // keeps ownership via the override, so a volume drag can't reload the
    // saved link) and leave playback as it is.
    if (ytRadioSeedId) ytOverrideUrl = `https://www.youtube.com/watch?v=${ytRadioSeedId}`
  }
}

// loadPlaylist() on a radio mix YouTube doesn't have (an old or obscure clip)
// fails silently — the player just keeps its current video, so Next looked
// dead. A mix that took holds a multi-entry playlist; one that didn't doesn't.
// Slow connections load the mix late, so poll for a while before concluding it
// isn't coming — a false "no mix" must never bounce the user anywhere.
const RADIO_CHECK_EVERY_MS = 2_000
const RADIO_CHECK_FOR_MS = 14_000
let ytRadioCheck: ReturnType<typeof setTimeout> | null = null
function ytCheckRadioLoaded(startedAt = Date.now()): void {
  if (ytRadioCheck) clearTimeout(ytRadioCheck)
  ytRadioCheck = setTimeout(() => {
    ytRadioCheck = null
    if (!ytRadioActive || !ytPlayer || !ytPlayerReady) return
    let size = 0
    try {
      size = ytPlayer.getPlaylist()?.length ?? 0
    } catch {
      /* frame mid-reload: treat as not loaded yet */
    }
    if (size >= 2) return
    if (Date.now() - startedAt < RADIO_CHECK_FOR_MS) {
      ytCheckRadioLoaded(startedAt)
      return
    }
    const seed = ytRadioSeedId
    if (seed) ytNoRadio.add(seed)
    ytNoRadioMix(seed)
  }, RADIO_CHECK_EVERY_MS)
}

// Clips YouTube has no radio mix for — remembered so Next answers at once.
const ytNoRadio = new Set<string>()

// No recommendations to ride (YouTube has no API for them). Stay on the
// current clip — never jump back to the saved link or loop the queue — and
// say so.
function ytNoRadioMix(seed: string | null): void {
  ytErrorToast("No recommended videos", "YouTube has no radio mix for this clip, so there's nothing to play after it.")
  ytRadioActive = false
  if (seed) ytOverrideUrl = `https://www.youtube.com/watch?v=${seed}`
}

// A mix-error skip that produced no playback within the grace period — the
// player holds a mix it can't walk (the load failed entirely, nextVideo()
// no-oped). Give up the way an error streak would instead of stalling.
function ytMixSkippedToNowhere(): void {
  ytMixSkipWatchdog = null
  // Toggled off / card-paused since the skip — nothing to restore.
  if (!ytPlayWanted || ytUserPaused) return
  const state = ytState()
  if (state === 1 || state === 3) return
  ytGiveUpMix(undefined)
}

// Loads the IFrame API script once. A failed/timeout load resets the cached
// promise so the next toggle can retry.
function loadYouTubeApi(): Promise<YTNamespace> {
  if (typeof window === "undefined") return Promise.reject(new Error("no window"))
  if (window.YT?.Player) return Promise.resolve(window.YT)
  if (ytApiPromise) return ytApiPromise

  ytApiPromise = new Promise<YTNamespace>((resolve, reject) => {
    const fail = (reason: string) => {
      ytApiPromise = null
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
  return ytApiPromise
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
let ytEndedTimer: ReturnType<typeof setTimeout> | null = null

function ytHandleEnded(): void {
  if (ytEndedTimer) clearTimeout(ytEndedTimer)
  ytEndedTimer = setTimeout(() => {
    ytEndedTimer = null
    const player = ytPlayer
    // Toggled off / card-paused while the grace period ran — stay stopped.
    if (!player || !ytPlayerReady || !ytPlayWanted || ytUserPaused) return
    // Anything (YouTube's own playlist walk, the user, a card action) moved
    // the player off ENDED in the meantime — nothing to advance.
    if (ytState() !== 0) return
    if (ytRadioActive) {
      // A radio mix the player stopped on — walk it on.
      player.nextVideo()
      return
    }
    if (parseYouTubeUrl(ytOverrideUrl ?? youtubeUrl)?.playlistId) {
      // A saved playlist: walk it on, and once its last entry has finished
      // move on to the queue (or start the playlist over).
      if (ytAtPlaylistEdge("end")) leaveFinishedPlaylist(player)
      else player.nextVideo()
      return
    }
    // Lone video: continue through the queue (cyclically), and with no queue
    // hand off to the radio mix — exactly what the card's Next button does.
    // After a radio failure the mix fallback stays silent for a while: an
    // automatic restore would end again into the same failing radio.
    const next = nextQueueUrl(youtubeUrl, youtubeQueue, ytLoadedRef)
    if (next) playYouTubeUrl(next)
    else if (Date.now() - ytRadioFailAt > 60_000) startYouTubeRadio()
  }, 2000)
}

// Safe read of whether the held playlist sits on its last/first entry.
function ytAtPlaylistEdge(edge: "end" | "start"): boolean {
  try {
    const list = ytPlayer?.getPlaylist()
    const index = ytPlayer?.getPlaylistIndex()
    if (!list || list.length === 0 || index === undefined || index < 0) return false
    return edge === "end" ? index >= list.length - 1 : index <= 0
  } catch {
    return false
  }
}

// A user playlist ran out: continue with the next link of [main, ...queue],
// or — nothing else to play — loop the playlist from its first entry.
function leaveFinishedPlaylist(player: YTPlayer): void {
  const next = nextQueueUrl(youtubeUrl, youtubeQueue, ytLoadedRef)
  if (next) {
    playYouTubeUrl(next)
    return
  }
  const ref = parseYouTubeUrl(ytOverrideUrl ?? youtubeUrl)
  if (ref) loadYtRef(player, ref)
}

function clearYtEndedTimer(): void {
  if (ytEndedTimer) {
    clearTimeout(ytEndedTimer)
    ytEndedTimer = null
  }
}

// Builds the embed iframe and attaches the IFrame API to it — but only once
// the embed document has actually loaded. The widget script starts posting
// into the frame the moment it attaches; attaching while the frame is still
// about:blank (page origin) is what produces the "target origin does not
// match" postMessage console errors from www-widgetapi.js.
// id of the always-mounted container the player iframe lives in
export const YT_PLAYER_HOST_ID = "yt-player-host"

let ytLoadTimer: ReturnType<typeof setTimeout> | null = null

// Throws away a player that never came up (or a dead one) so the next
// enable builds a fresh iframe instead of finding the stuck one.
function resetYtPlayer(): void {
  if (ytLoadTimer) clearTimeout(ytLoadTimer)
  ytLoadTimer = null
  ytIframe?.remove()
  ytPlayer = null
  ytIframe = null
  ytPlayerReady = false
  ytLoadedRef = null
}

function ensureYtPlayer(api: YTNamespace, ref: YouTubeRef): void {
  if (ytIframe) return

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
  ytIframe = iframe
  ytLoadedRef = youTubeRefKeyOf(ref) // the src already holds this ref

  // Covers the whole bring-up through onReady — an error page also fires
  // the iframe's `load`, so that event alone proves nothing.
  if (ytLoadTimer) clearTimeout(ytLoadTimer)
  ytLoadTimer = setTimeout(() => {
    ytLoadTimer = null
    if (ytIframe !== iframe || ytPlayerReady) return
    if (ytPlayWanted) {
      ytErrorToast("YouTube unavailable", "The player couldn't load — check your connection and try again.")
    }
    resetYtPlayer()
  }, 15_000)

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
    if (ytPlayer || ytIframe !== iframe) return

    ytPlayer = new api.Player(iframe, {
      events: {
        onStateChange: ({ data }) => {
          if (ytIframe !== iframe) return
          // A track actually playing ends the error-skip lap (see onError)
          // and proves the last mix-error skip landed somewhere.
          if (data === 1) {
            ytErrorSkipOrigin = null
            ytMixErrorStreak = 0
            if (ytMixSkipWatchdog) {
              clearTimeout(ytMixSkipWatchdog)
              ytMixSkipWatchdog = null
            }
            ytSkipRadioSeed()
          } else if (data === 0) ytHandleEnded()
        },
        onReady: ({ target }) => {
          if (ytIframe !== iframe) return
          if (ytLoadTimer) clearTimeout(ytLoadTimer)
          ytLoadTimer = null
          ytPlayerReady = true
          target.setVolume(ytWantedVolume)
          if (!ytPlayWanted) {
            target.pauseVideo()
            return
          }
          // Reconcile with what should be playing NOW — the saved link may
          // have changed (or the card navigated to a queue entry) while the
          // player was still loading.
          const current = parseYouTubeUrl(ytOverrideUrl ?? youtubeUrl)
          if (current && youTubeRefKeyOf(current) !== ytLoadedRef) loadYtRef(target, current)
          // Ended (0) needs an explicit user action to restart — an automatic
          // playVideo() here would rewind a finished track from 0:00.
          else if (!ytUserPaused && ytState() !== 0) target.playVideo()
        },
        onError: ({ data }) => {
          // Dead track inside a mix the player is walking (a saved playlist
          // or a radio): skip past it the way YouTube's own player does.
          // Killing the whole mix here — the old behavior — sent every Next
          // that crossed an embed-blocked track back to the saved song
          // (toast → radio dies → saved track replays), which read as "skip
          // loops on the same song".
          const holdsMix = ytRadioActive || !!ytLoadedRef?.startsWith("p:")
          if (holdsMix) {
            const now = Date.now()
            ytMixErrorStreak = now - ytLastMixErrorAt < 10_000 ? ytMixErrorStreak + 1 : 1
            ytLastMixErrorAt = now
            if (ytMixErrorStreak > 3) {
              // Errors keep coming — the mix itself won't play. Skipping on
              // would just cycle error to error.
              ytMixErrorStreak = 0
              ytGiveUpMix(data)
              return
            }
            ytPlayer?.nextVideo()
            // If the skip lands nowhere (the whole mix failed to load,
            // nextVideo no-ops), hand back to the saved link after a grace
            // period instead of stalling silently.
            if (ytMixSkipWatchdog) clearTimeout(ytMixSkipWatchdog)
            ytMixSkipWatchdog = setTimeout(ytMixSkippedToNowhere, 8_000)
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
          if (ytOverrideUrl) {
            const origin = ytErrorSkipOrigin ?? ytLoadedRef
            ytErrorSkipOrigin = origin
            const next = nextQueueUrl(youtubeUrl, youtubeQueue, ytLoadedRef)
            if (next && youTubeRefKey(next) !== origin) {
              playYouTubeUrl(next)
              return
            }
            ytErrorSkipOrigin = null
            ytOverrideUrl = null
            ytLoadedRef = null
            playYouTube(ytWantedVolume / 100)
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
    return ytPlayer?.getPlayerState() ?? -1
  } catch {
    return -1
  }
}

// A playlist link that names a video (watch?v=X&list=PL…) must start on X,
// not the playlist's first entry. loadPlaylist only takes an index, and the
// link's index= may be missing or stale, so once the playlist is in, find X
// and jump to it. Polls briefly (slow connections load the list late) and
// stands down as soon as the user navigates or other content loads.
let ytAlignTimer: ReturnType<typeof setTimeout> | null = null
function clearYtAlign(): void {
  if (ytAlignTimer) clearTimeout(ytAlignTimer)
  ytAlignTimer = null
}
function ytAlignPlaylistStart(videoId: string, startedAt = Date.now()): void {
  clearYtAlign()
  ytAlignTimer = setTimeout(() => {
    ytAlignTimer = null
    if (!ytPlayer || !ytPlayerReady) return
    let list: string[] | null = null
    let index = -1
    let playing: string | null = null
    try {
      list = ytPlayer.getPlaylist()
      index = ytPlayer.getPlaylistIndex()
      playing = ytPlayer.getVideoData()?.video_id || null
    } catch {
      /* frame mid-load: try again below */
    }
    if (playing === videoId) return
    if (list && list.length > 0) {
      const at = list.indexOf(videoId)
      // Not in the list (removed, or past the part YouTube hands the embed):
      // leave the playlist where it started rather than guess.
      if (at >= 0 && at !== index) ytPlayer.playVideoAt(at)
      return
    }
    if (Date.now() - startedAt < 10_000) ytAlignPlaylistStart(videoId, startedAt)
  }, 500)
}

function loadYtRef(player: YTPlayer, ref: YouTubeRef): void {
  // Fresh content, fresh error lap — a streak accumulated by the previous
  // track or mix must not push the new one over the give-up threshold.
  ytMixErrorStreak = 0
  clearYtAlign()
  // loadVideoById/loadPlaylist both start playback — no separate play needed
  if (ref.playlistId) {
    ytLoadedRef = youTubeRefKeyOf(ref)
    player.loadPlaylist({ list: ref.playlistId, listType: "playlist", ...(ref.index !== undefined ? { index: ref.index } : {}) })
    if (ref.videoId) ytAlignPlaylistStart(ref.videoId)
  } else if (ref.videoId) {
    ytLoadedRef = `v:${ref.videoId}`
    player.loadVideoById(ref.videoId)
  }
}

export function playYouTube(volume: number): void {
  const ref = parseYouTubeUrl(youtubeUrl)
  if (!ref) {
    ytErrorToast("No YouTube link set", "Paste a YouTube link in the sound mixer, then toggle it again.")
    return
  }
  ytWantedVolume = Math.round(volume * 100)
  ytPlayWanted = true
  // A save while card-paused auto-plays the new link — the pause belonged to
  // the old track. Only on a genuine settings-driven switch, though: while
  // the card navigates a queue or a radio mix, the loaded ref is
  // deliberately not the saved link, and clearing the flag on that mismatch
  // would resurrect playback on unrelated setting changes (the exact bug
  // ytUserPaused exists for).
  const refChanged = youTubeRefKeyOf(ref) !== ytLoadedRef
  const settingsOwnsPlayer = !ytOverrideUrl && !ytRadioActive
  if (refChanged && settingsOwnsPlayer) ytUserPaused = false

  if (ytPlayer && ytPlayerReady) {
    ytPlayer.setVolume(ytWantedVolume)
    if (refChanged && settingsOwnsPlayer) {
      loadYtRef(ytPlayer, ref)
    } else if (!ytUserPaused && ytState() !== 0) {
      // Same content: a card-paused player stays paused, and a naturally
      // ENDED track stays ended — unrelated setting changes (e.g. a volume
      // drag) must never rewind a finished track to 0:00. Playback resumes
      // via the card's play button or a sound re-toggle (stopSound clears
      // the flags).
      ytPlayer.playVideo()
    }
    return
  }

  // Not ready yet: build the frame for what should actually play (the
  // card's queue entry, if it navigated while we were loading) — onReady
  // applies volume and the wanted play state, and reconciles the ref if the
  // wanted content changed in the meantime.
  const bootstrapRef = (ytOverrideUrl ? parseYouTubeUrl(ytOverrideUrl) : null) ?? ref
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
  currentTime: number // seconds
  duration: number // seconds; 0 until the player reports it (live streams: always 0)
  title: string // empty when nothing is loaded (e.g. right after an embed error)
  videoId: string | null // the ACTUAL current track (advances on playlists)
  isPlaylist: boolean // the player holds a playlist or radio mix — "next" walks it
  loadedRefKey: string | null // what the player holds ("v:ID"/"p:ID") — the queue position
}

export function getYouTubePlayerInfo(): YouTubePlayerInfo | null {
  if (!ytPlayer || !ytPlayerReady) return null
  try {
    const state = ytPlayer.getPlayerState()
    let title = ""
    let videoId: string | null = null
    try {
      const data = ytPlayer.getVideoData()
      title = data.title
      videoId = data.video_id || null
    } catch {
      /* between tracks / nothing loaded yet */
    }
    return {
      playing: state === 1 || state === 3,
      currentTime: ytPlayer.getCurrentTime() || 0,
      duration: ytPlayer.getDuration() || 0,
      title,
      videoId,
      isPlaylist: ytRadioActive || !!parseYouTubeUrl(ytOverrideUrl ?? youtubeUrl)?.playlistId,
      loadedRefKey: ytLoadedRef,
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
  return ytLoadedRef
}

export function toggleYouTubePlayback(): void {
  if (!ytPlayer || !ytPlayerReady) return
  let state = -1
  try {
    state = ytPlayer.getPlayerState()
  } catch {
    return
  }
  if (state === 1 || state === 3) {
    ytPlayWanted = false
    ytUserPaused = true
    ytPlayer.pauseVideo()
  } else {
    ytPlayWanted = true
    ytUserPaused = false
    // Ended (0): playVideo alone can stall — restart the track explicitly
    if (state === 0) ytPlayer.seekTo(0, true)
    ytPlayer.playVideo()
  }
}

export function seekYouTubeTo(seconds: number): void {
  if (!ytPlayer || !ytPlayerReady) return
  ytPlayer.seekTo(seconds, true)
}

// Restarts the currently loaded track from the top — the lone-single-video
// fallback for the card's Previous. An ENDED player needs an explicit play
// after the seek or it stays stopped; a user-paused one keeps its pause
// (the restart lands at 0:00 and play resumes from there).
export function restartYouTubeTrack(): void {
  if (!ytPlayer || !ytPlayerReady) return
  ytPlayer.seekTo(0, true)
  if (ytState() === 0) ytPlayer.playVideo()
}

// Advances whatever playlist the player currently holds (a saved playlist or
// a radio mix). A lone single video has nothing to advance to — the card
// only calls this when info.isPlaylist, and falls back to queue/radio
// navigation otherwise.
export function nextYouTubeTrack(): boolean {
  if (!ytPlayer || !ytPlayerReady) return false
  clearYtAlign()
  // nextVideo() does nothing on a saved playlist's last entry — leave it for
  // the queue (or restart it) the way a natural finish does. A radio mix
  // keeps walking inside itself.
  if (!ytRadioActive && ytAtPlaylistEdge("end")) leaveFinishedPlaylist(ytPlayer)
  else ytPlayer.nextVideo()
  return true
}

// Steps back through whatever playlist the player currently holds. Marks the
// moment so ytSkipRadioSeed stands down — landing back on the seed song was
// the point of the press, not a wrap-around bug to bounce off.
export function previousYouTubeTrack(): boolean {
  if (!ytPlayer || !ytPlayerReady) return false
  clearYtAlign()
  ytManualNavAt = Date.now()
  // First entry of a saved playlist: step back out into the queue.
  if (!ytRadioActive && ytAtPlaylistEdge("start")) {
    const prev = previousQueueUrl(youtubeUrl, youtubeQueue, ytLoadedRef)
    if (prev) {
      playYouTubeUrl(prev)
      return true
    }
  }
  try {
    ytPlayer.previousVideo()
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
export function playYouTubeUrl(url: string): boolean {
  const ref = parseYouTubeUrl(url)
  if (!ref) return false
  ytOverrideUrl = url
  ytRadioActive = false
  ytPlayWanted = true
  ytUserPaused = false
  if (ytPlayer && ytPlayerReady) {
    ytPlayer.setVolume(ytWantedVolume)
    if (youTubeRefKeyOf(ref) !== ytLoadedRef) loadYtRef(ytPlayer, ref)
    // Same track but ended: playVideo alone can stall — restart explicitly
    else if (ytState() === 0) ytPlayer.seekTo(0, true)
    else ytPlayer.playVideo()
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
let ytRadioSeedId: string | null = null
let ytSeedSkipAt = 0
function ytSkipRadioSeed(): void {
  if (!ytRadioActive || !ytRadioSeedId || !ytPlayer || !ytPlayerReady) return
  let playing: string | null = null
  try {
    playing = ytPlayer.getVideoData()?.video_id || null
  } catch {
    return
  }
  if (playing !== ytRadioSeedId) return
  // A Previous that deliberately lands on the seed was the user's choice —
  // bouncing off it would read as "Previous doesn't work".
  if (Date.now() - ytManualNavAt < 5_000) return
  const now = Date.now()
  if (now - ytSeedSkipAt < 10_000) return
  ytSeedSkipAt = now
  ytPlayer.nextVideo()
}

/**
 * Start the auto-generated radio mix seeded from the currently loaded video
 * (what YouTube's own autoplay rides). The player loads it as a playlist, so
 * nextVideo() then walks the mix. Starts past the seed (index 1) and
 * ytSkipRadioSeed covers the wrap-around. Returns false when there is no
 * ready player or nothing loaded to seed from.
 */
export function startYouTubeRadio(): boolean {
  if (!ytPlayer || !ytPlayerReady) return false
  clearYtAlign()
  let videoId: string | null = null
  try {
    videoId = ytPlayer.getVideoData()?.video_id || null
  } catch {
    return false
  }
  if (!videoId) return false
  if (ytNoRadio.has(videoId)) {
    ytNoRadioMix(videoId)
    return false
  }
  try {
    // Like loadVideoById, loadPlaylist starts playback on its own. index: 1
    // skips the mix's first entry — the seed video itself, which would read
    // as "Next replayed my song".
    ytPlayer.loadPlaylist({ list: youTubeRadioListId(videoId), listType: "playlist", index: 1 })
  } catch {
    return false
  }
  ytRadioActive = true
  ytRadioSeedId = videoId
  ytOverrideUrl = null
  ytPlayWanted = true
  ytUserPaused = false
  // The mix seeds from this video — record it so a settings-driven switch
  // doesn't see a ref mismatch and reload the saved link mid-mix.
  ytLoadedRef = `v:${videoId}`
  ytCheckRadioLoaded()
  return true
}

// Mute (sound still enabled): pause but keep queue/radio position and a
// card pause, so unmuting resumes the same track instead of the saved link.
export function suspendYouTube(): void {
  ytPlayWanted = false
  clearYtEndedTimer()
  if (ytMixSkipWatchdog) {
    clearTimeout(ytMixSkipWatchdog)
    ytMixSkipWatchdog = null
  }
  try {
    if (ytPlayer && ytPlayerReady) ytPlayer.pauseVideo()
  } catch {
    /* frame mid-reload — onReady honours ytPlayWanted */
  }
}

// A saved link played from the settings flow: drops any card-chosen
// override/radio/pause so the saved link owns the player again.
export function playSavedYouTube(volume: number): void {
  ytOverrideUrl = null
  ytRadioActive = false
  ytUserPaused = false
  playYouTube(volume)
}

// The sound toggled off in the mixer.
export function stopYouTube(): void {
  ytPlayWanted = false
  clearYtAlign()
  // A pending track-end advance belongs to the playback being stopped.
  clearYtEndedTimer()
  // So does a pending mix-error restore.
  if (ytMixSkipWatchdog) {
    clearTimeout(ytMixSkipWatchdog)
    ytMixSkipWatchdog = null
  }
  // A sound re-toggle is an explicit "play again" — clear any card pause
  // and forget queue/radio navigation, so the next enable starts from the
  // saved link again.
  ytUserPaused = false
  ytOverrideUrl = null
  ytRadioActive = false
  // Pause but keep the player — recreating the iframe takes seconds, so a
  // re-toggle should resume instantly. A not-yet-ready player needs nothing:
  // onReady checks ytPlayWanted before starting.
  // A track that had already ENDED keeps its loaded ref forgotten, though —
  // otherwise the next enable takes the "same content" path and the
  // ended-guard skips playVideo, leaving the re-toggle silent.
  const ended = ytState() === 0
  if (ended) ytLoadedRef = null
  if (ytPlayer && ytPlayerReady) ytPlayer.pauseVideo()
}

export function setYouTubeVolume(volume: number): void {
  // A player still loading gets the value in playYouTube/onReady instead
  if (ytPlayer && ytPlayerReady) ytPlayer.setVolume(Math.round(volume * 100))
}
