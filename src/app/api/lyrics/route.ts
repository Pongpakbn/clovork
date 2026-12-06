// Server-side lookup of song lyrics on LRCLIB (https://lrclib.net, a free,
// community-run lyrics database that needs no key). The browser never talks to
// it directly (our CSP is connect-src 'self'), and the query is rebuilt here
// from a bounded string so the endpoint can only ever reach lrclib.net.
//
// Best effort: the query is a cleaned-up YouTube title, so a match is a guess
// and can be wrong or missing. Callers must treat "no lyrics" as normal.

import { NextResponse } from "next/server"
import { lyricsQueryFromTitle } from "@/lib/lyrics"

const OK_TTL_MS = 24 * 60 * 60 * 1000
const MISS_TTL_MS = 10 * 60 * 1000
const CACHE_MAX = 300
type Body = { synced: string | null; plain: string | null }
const cache = new Map<string, { expires: number; body: Body | null }>()

const RATE_LIMIT = 20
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

interface LrclibHit {
  duration?: number
  syncedLyrics?: string | null
  plainLyrics?: string | null
}

const CACHE_HEADERS = { "Cache-Control": "public, max-age=3600, s-maxage=86400" }

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const title = (params.get("title") ?? "").slice(0, 200)
  const duration = Number(params.get("duration") ?? 0)
  const query = lyricsQueryFromTitle(title)
  if (query.length < 3) return NextResponse.json({ error: "no title" }, { status: 400 })

  const key = `${query.toLowerCase()}|${Math.round(duration / 5)}`
  const hit = cache.get(key)
  if (hit && hit.expires > Date.now()) {
    return hit.body ? NextResponse.json(hit.body, { headers: CACHE_HEADERS }) : NextResponse.json({ error: "not found" }, { status: 404 })
  }
  if (rateLimited(clientIp(request))) {
    return NextResponse.json({ error: "too many requests" }, { status: 429, headers: { "Retry-After": "60" } })
  }

  try {
    const res = await fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(query)}`, {
      signal: AbortSignal.timeout(6000),
      headers: { "User-Agent": "Clovork (https://clovork.vercel.app)" },
    })
    if (!res.ok) return NextResponse.json({ error: "lookup failed" }, { status: 502 })
    const results = (await res.json()) as LrclibHit[]
    // Prefer a synced match whose length is close to the video's; a wildly
    // different length is a different recording (or a different song).
    const usable = (Array.isArray(results) ? results : []).filter(r => r.syncedLyrics || r.plainLyrics)
    const near = (r: LrclibHit) => (duration > 0 && r.duration ? Math.abs(r.duration - duration) : 0)
    const candidates = duration > 0 ? usable.filter(r => !r.duration || near(r) <= 8) : usable
    candidates.sort((a, b) => Number(!!b.syncedLyrics) - Number(!!a.syncedLyrics) || near(a) - near(b))
    const best = candidates[0]
    const body: Body | null = best ? { synced: best.syncedLyrics ?? null, plain: best.plainLyrics ?? null } : null
    if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!)
    cache.set(key, { expires: Date.now() + (body ? OK_TTL_MS : MISS_TTL_MS), body })
    return body ? NextResponse.json(body, { headers: CACHE_HEADERS }) : NextResponse.json({ error: "not found" }, { status: 404 })
  } catch {
    return NextResponse.json({ error: "lookup failed" }, { status: 502 })
  }
}
