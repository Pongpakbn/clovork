// Server-side YouTube search for the now-playing card. Uses the official YouTube
// Data API v3 (search.list), so it needs a key in YOUTUBE_API_KEY; without one the
// endpoint answers 503 "not_configured" and the UI says so. The browser never sees
// the key, and the request is rebuilt here from a bounded query string.
//
// search.list costs 100 quota units per call (10,000/day by default), so results
// are cached in memory and callers are rate limited per IP.

import { NextResponse } from "next/server"

const TTL_MS = 60 * 60 * 1000
const CACHE_MAX = 200
interface Item {
  id: string
  title: string
  channel: string
  thumb: string
}
const cache = new Map<string, { expires: number; items: Item[] }>()

const RATE_LIMIT = 10
const RATE_WINDOW_MS = 60_000
const hits = new Map<string, number[]>()

function clientIp(request: Request): string {
  const h = request.headers
  const realIp = h?.get("x-real-ip")?.trim()
  if (realIp) return realIp
  return h?.get("x-forwarded-for")?.split(",").map(s => s.trim()).filter(Boolean).at(-1) || "unknown"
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
  return false
}

interface ApiItem {
  id?: { videoId?: string }
  snippet?: { title?: string; channelTitle?: string; thumbnails?: { medium?: { url?: string }; default?: { url?: string } } }
}

const decode = (s: string) =>
  s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")

export async function GET(request: Request) {
  const key = process.env.YOUTUBE_API_KEY
  if (!key) return NextResponse.json({ error: "not_configured" }, { status: 503 })

  const q = (new URL(request.url).searchParams.get("q") ?? "").trim().slice(0, 120)
  if (q.length < 2) return NextResponse.json({ error: "no query" }, { status: 400 })

  const ck = q.toLowerCase()
  const hit = cache.get(ck)
  if (hit && hit.expires > Date.now()) return NextResponse.json({ items: hit.items })
  if (rateLimited(clientIp(request))) {
    return NextResponse.json({ error: "too many requests" }, { status: 429, headers: { "Retry-After": "60" } })
  }

  try {
    const url = new URL("https://www.googleapis.com/youtube/v3/search")
    url.search = new URLSearchParams({
      part: "snippet",
      type: "video",
      videoEmbeddable: "true",
      maxResults: "8",
      q,
      key,
    }).toString()
    const res = await fetch(url, { signal: AbortSignal.timeout(6000) })
    // 403 from the Data API is its daily quota running out (or a bad key).
    if (res.status === 403) return NextResponse.json({ error: "quota" }, { status: 429 })
    if (!res.ok) return NextResponse.json({ error: "search failed" }, { status: 502 })
    const data = (await res.json()) as { items?: ApiItem[] }
    const items: Item[] = (data.items ?? [])
      .filter(i => i.id?.videoId && i.snippet?.title)
      .map(i => ({
        id: i.id!.videoId!,
        title: decode(i.snippet!.title!),
        channel: decode(i.snippet!.channelTitle ?? ""),
        thumb: i.snippet!.thumbnails?.medium?.url ?? i.snippet!.thumbnails?.default?.url ?? "",
      }))
    if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!)
    cache.set(ck, { expires: Date.now() + TTL_MS, items })
    return NextResponse.json({ items })
  } catch {
    return NextResponse.json({ error: "search failed" }, { status: 502 })
  }
}
