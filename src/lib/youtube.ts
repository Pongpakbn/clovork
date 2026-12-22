// YouTube link → embeddable player reference for the custom YouTube sound.
// Browser apps can only play YouTube content through YouTube's own IFrame
// Player — this extracts the video/playlist IDs that player needs.

export interface YouTubeRef {
  videoId?: string
  playlistId?: string
  // 0-based position of videoId in the playlist, from a watch link's index=
  // (1-based there). Only a hint for loading: the player still checks it
  // landed on videoId.
  index?: number
}

const YT_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com",
  "youtu.be",
  "www.youtu.be",
])

// YouTube video IDs are exactly 11 chars of [A-Za-z0-9_-]
const VIDEO_ID = /^[\w-]{11}$/
// Playlist ids (PL…, OLAK5uy_…, UU…, FL…) are 10–64 chars of the same alphabet
const PLAYLIST_ID = /^[\w-]{10,64}$/

/**
 * Parse a pasted YouTube link into what the IFrame player can load, or null
 * when it isn't a usable https YouTube URL. Accepts watch/shorts/live/embed
 * paths, youtu.be short links, and playlist (list=) links. A watch URL that
 * also carries list= keeps both: the player loads the playlist and starts on
 * that video (index= is kept as a hint). Auto-generated mixes (RD…/UL… radio)
 * are rejected — the IFrame player can't embed them.
 */
export function parseYouTubeUrl(raw: string): YouTubeRef | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  // A link typed without its scheme (youtu.be/…) gets https://; an explicit
  // scheme — http:// included — is parsed as written and judged below.
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  let url: URL
  try {
    url = new URL(withScheme)
  } catch {
    return null
  }
  if (url.protocol !== "https:" || !YT_HOSTS.has(url.hostname)) return null

  let videoId: string | undefined
  let playlistId: string | undefined

  if (url.hostname === "youtu.be" || url.hostname === "www.youtu.be") {
    videoId = url.pathname.split("/").filter(Boolean)[0]
  } else if (url.pathname.replace(/\/+$/, "") === "/watch") {
    videoId = url.searchParams.get("v") ?? undefined
  } else {
    // /shorts/ID, /live/ID, /embed/ID, /v/ID, /e/ID
    const parts = url.pathname.split("/").filter(Boolean)
    if (["shorts", "live", "embed", "v", "e"].includes(parts[0]) && parts[1]) {
      videoId = parts[1]
    }
  }

  const list = url.searchParams.get("list")
  if (list && !/^(RD|UL|LL|WL)/.test(list) && PLAYLIST_ID.test(list)) playlistId = list

  // /embed/videoseries carries its content in list=, never a video id
  if (videoId && (videoId === "videoseries" || !VIDEO_ID.test(videoId))) videoId = undefined
  if (!videoId && !playlistId) return null
  const indexParam = Number(url.searchParams.get("index"))
  const index =
    playlistId && videoId && Number.isInteger(indexParam) && indexParam >= 1 && indexParam <= 5000 ? indexParam - 1 : undefined
  return index === undefined ? { videoId, playlistId } : { videoId, playlistId, index }
}

// Cover thumbnail for the now-playing card. i.ytimg.com serves these without
// auth for every video; mqdefault (320×180) suits a small card and is always
// present (hqdefault can letterbox with black bars on 4:3 sources).
export function youTubeThumbnailUrl(videoId: string): string {
  return `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/mqdefault.jpg`
}

/**
 * Stable identity of a link's content — "v:ID" for a single video, "p:ID" for
 * a playlist, "p:ID@VIDEO" for a playlist link that starts on a given video
 * (so changing only the start video still counts as new content). audio.ts
 * compares these against what the player currently holds.
 */
export function youTubeRefKey(raw: string): string | null {
  const ref = parseYouTubeUrl(raw)
  return ref ? youTubeRefKeyOf(ref) : null
}

export function youTubeRefKeyOf(ref: YouTubeRef): string {
  if (ref.playlistId) return ref.videoId ? `p:${ref.playlistId}@${ref.videoId}` : `p:${ref.playlistId}`
  return `v:${ref.videoId}`
}

/**
 * List id of the auto-generated radio mix seeded from a video (what YouTube's
 * own "autoplay" rides). Bypasses parseYouTubeUrl, which deliberately rejects
 * RD links as user input.
 */
export function youTubeRadioListId(videoId: string): string {
  return `RD${videoId}`
}
