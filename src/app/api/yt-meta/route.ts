// Server-side proxy for YouTube's oEmbed endpoint. The browser can't call
// youtube.com directly (the endpoint sends no CORS headers), so queue rows
// could never show track titles — this fetches same-origin instead.
//
// The raw link never reaches fetch: it's parsed here and the oEmbed URL is
// rebuilt from the parsed video/playlist id, so the endpoint can only ever
// talk to youtube.com and can't be used to probe other hosts.

import { NextResponse } from "next/server"
import { parseYouTubeUrl, youTubeRefKeyOf } from "@/lib/youtube"

// In-process cache + rate limit: fine for the current single-server deploy,
// not shared across instances or restarts.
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
// mounting at once doesn't trip it). The IP comes from x-forwarded-for, which
// is only trustworthy behind a reverse proxy that sets it — verify on deploy.
const RATE_LIMIT = 30
const RATE_WINDOW_MS = 60_000
const hits = new Map<string, number[]>()

function clientIp(request: Request): string {
  const h = request.headers
  return h?.get("x-forwarded-for")?.split(",")[0]?.trim() || h?.get("x-real-ip") || "unknown"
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
    return hit.status === 200
      ? NextResponse.json(hit.body, { headers: { "Cache-Control": "public, max-age=86400" } })
      : NOT_FOUND()
  }
  if (rateLimited(clientIp(request))) {
    return NextResponse.json({ error: "too many requests" }, { status: 429, headers: { "Retry-After": "60" } })
  }
  const canonical = ref.playlistId
    ? `https://www.youtube.com/playlist?list=${ref.playlistId}`
    : `https://www.youtube.com/watch?v=${ref.videoId}`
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
      const status = res.status === 429 ? 503 : 502
      return NextResponse.json({ error: "lookup failed" }, { status })
    }
    const data = (await res.json()) as { title?: unknown; thumbnail_url?: unknown }
    if (typeof data.title !== "string") {
      return NextResponse.json({ error: "unexpected response" }, { status: 502 })
    }
    const out = {
      title: data.title,
      thumbnail_url: typeof data.thumbnail_url === "string" ? data.thumbnail_url : null,
    }
    cacheSet(key, { expires: Date.now() + OK_TTL_MS, status: 200, body: out })
    // Titles don't change — let the browser skip repeat lookups for a day.
    return NextResponse.json(out, { headers: { "Cache-Control": "public, max-age=86400" } })
  } catch {
    return NextResponse.json({ error: "lookup failed" }, { status: 502 })
  }
}
