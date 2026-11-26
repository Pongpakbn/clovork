// Server-side proxy for YouTube's oEmbed endpoint. The browser can't call
// youtube.com directly (the endpoint sends no CORS headers), so queue rows
// could never show track titles — this fetches same-origin instead.
//
// The raw link never reaches fetch: it's parsed here and the oEmbed URL is
// rebuilt from the parsed video/playlist id, so the endpoint can only ever
// talk to youtube.com and can't be used to probe other hosts.

import { NextResponse } from "next/server"
import { parseYouTubeUrl, youTubeRefKeyOf, youTubeThumbnailUrl } from "@/lib/youtube"

// In-process cache + rate limit. On Vercel each function instance has its own
// copy, lost on a cold start, so the shared cache is the CDN: successful answers
// carry s-maxage (see CACHE_HEADERS) and repeat lookups never reach this code.
const CACHE_MAX = 500
const OK_TTL_MS = 24 * 60 * 60 * 1000
const MISS_TTL_MS = 5 * 60 * 1000
type Cached = { expires: number; status: 200; body: { title: string; thumbnail_url: string | null } } | { expires: number; status: 404 }
const cache = new Map<string, Cached>()

function cacheSet(key: string, value: Cached): void {
  cache.delete(key)
  cache.set(key, value)
  if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value!)
}

// Per-IP limit on upstream lookups (cache hits are free, so a 50-row queue
// mounting at once doesn't trip it), plus a global ceiling. Client IP headers
// are only as honest as the reverse proxy in front: a client can spoof them,
// or every request can land in one "unknown" bucket when no proxy sets them.
// The global ceiling bounds upstream traffic either way.
const RATE_LIMIT = 30
const GLOBAL_RATE_LIMIT = 300
const RATE_WINDOW_MS = 60_000
const hits = new Map<string, number[]>()
let globalHits: number[] = []

// On Vercel both x-real-ip and x-forwarded-for are set by the edge to the
// client's address (a client-sent value is overwritten), so prefer x-real-ip.
// Behind a proxy that appends instead, take the LAST x-forwarded-for entry:
// earlier entries are whatever the client sent.
function clientIp(request: Request): string {
  const h = request.headers
  const realIp = h?.get("x-real-ip")?.trim()
  if (realIp) return realIp
  const forwarded = h?.get("x-forwarded-for")?.split(",").map(s => s.trim()).filter(Boolean)
  return forwarded?.at(-1) || "unknown"
}

function globalLimited(): boolean {
  const now = Date.now()
  globalHits = globalHits.filter(t => now - t < RATE_WINDOW_MS)
  if (globalHits.length >= GLOBAL_RATE_LIMIT) return true
  globalHits.push(now)
  return false
}

function rateLimited(ip: string): boolean {
  const now = Date.now()
  const recent = (hits.get(ip) ?? []).filter(t => now - t < RATE_WINDOW_MS)
  if (recent.length >= RATE_LIMIT) {
    hits.set(ip, recent)
    return true
  }
  recent.push(now)
  hits.set(ip, recent)
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (v.every(t => now - t >= RATE_WINDOW_MS)) hits.delete(k)
  }
  return false
}

const NOT_FOUND = () => NextResponse.json({ error: "lookup failed" }, { status: 404 })

// Titles don't change: browsers keep them a day, and so does Vercel's CDN
// (s-maxage), so a queue reopened anywhere is answered at the edge.
const CACHE_HEADERS = { "Cache-Control": "public, max-age=86400, s-maxage=86400" }

// Some videos (live streams such as lofi radios) come back from oEmbed with no
// top-level title or thumbnail, only the embed html. The iframe's title
// attribute still names the video, so read it from there.
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" }
function titleFromEmbedHtml(html: unknown): string | null {
  if (typeof html !== "string") return null
  const m = /\btitle="([^"]*)"/.exec(html)
  if (!m) return null
  const title = m[1]
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&(amp|lt|gt|quot|apos);/g, (_, e: string) => ENTITIES[e])
    .trim()
  return title || null
}

export async function GET(request: Request) {
  const raw = new URL(request.url).searchParams.get("url") ?? ""
  if (raw.length > 500) {
    return NextResponse.json({ error: "link too long" }, { status: 400 })
  }
  const ref = parseYouTubeUrl(raw)
  if (!ref) {
    return NextResponse.json({ error: "not a YouTube link" }, { status: 400 })
  }
  const key = youTubeRefKeyOf(ref)
  const hit = cache.get(key)
  if (hit && hit.expires > Date.now()) {
    return hit.status === 200 ? NextResponse.json(hit.body, { headers: CACHE_HEADERS }) : NOT_FOUND()
  }
  if (rateLimited(clientIp(request)) || globalLimited()) {
    return NextResponse.json({ error: "too many requests" }, { status: 429, headers: { "Retry-After": "60" } })
  }
  // A playlist link that names a video starts on that video, so the queue row
  // shows the video's title; only a bare playlist link shows the playlist's.
  const canonical = ref.videoId
    ? `https://www.youtube.com/watch?v=${ref.videoId}`
    : `https://www.youtube.com/playlist?list=${ref.playlistId}`
  try {
    const res = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(canonical)}&format=json`, {
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) {
      // 401/403/404: private, removed or not embeddable — a stable answer.
      if (res.status === 401 || res.status === 403 || res.status === 404) {
        cacheSet(key, { expires: Date.now() + MISS_TTL_MS, status: 404 })
        return NOT_FOUND()
      }
      // Upstream throttling vs. any other failure: transient, never cached.
      console.warn(`[yt-meta] oEmbed answered ${res.status} for ${key}`)
      const status = res.status === 429 ? 503 : 502
      return NextResponse.json({ error: "lookup failed" }, { status })
    }
    const data = (await res.json()) as { title?: unknown; thumbnail_url?: unknown; html?: unknown }
    const title = (typeof data.title === "string" && data.title.trim()) || titleFromEmbedHtml(data.html)
    if (!title) {
      // A stable answer for this video, not an outage: cache it like a miss
      // so every queue mount doesn't ask YouTube again.
      console.warn(`[yt-meta] oEmbed had no title for ${key}`)
      cacheSet(key, { expires: Date.now() + MISS_TTL_MS, status: 404 })
      return NOT_FOUND()
    }
    const out = {
      title,
      thumbnail_url:
        typeof data.thumbnail_url === "string" ? data.thumbnail_url : ref.videoId ? youTubeThumbnailUrl(ref.videoId) : null,
    }
    cacheSet(key, { expires: Date.now() + OK_TTL_MS, status: 200, body: out })
    return NextResponse.json(out, { headers: CACHE_HEADERS })
  } catch (error) {
    console.warn(`[yt-meta] oEmbed lookup failed for ${key}:`, error instanceof Error ? error.message : error)
    return NextResponse.json({ error: "lookup failed" }, { status: 502 })
  }
}
