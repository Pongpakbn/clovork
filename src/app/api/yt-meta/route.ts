// Server-side proxy for YouTube's oEmbed endpoint. The browser can't call
// youtube.com directly (the endpoint sends no CORS headers), so queue rows
// could never show track titles — this fetches same-origin instead.
//
// The raw link never reaches fetch: it's parsed here and the oEmbed URL is
// rebuilt from the parsed video/playlist id, so the endpoint can only ever
// talk to youtube.com and can't be used to probe other hosts.

import { NextResponse } from "next/server"
import { parseYouTubeUrl } from "@/lib/youtube"

export async function GET(request: Request) {
  const raw = new URL(request.url).searchParams.get("url") ?? ""
  if (raw.length > 500) {
    return NextResponse.json({ error: "link too long" }, { status: 400 })
  }
  const ref = parseYouTubeUrl(raw)
  if (!ref) {
    return NextResponse.json({ error: "not a YouTube link" }, { status: 400 })
  }
  const canonical = ref.playlistId
    ? `https://www.youtube.com/playlist?list=${ref.playlistId}`
    : `https://www.youtube.com/watch?v=${ref.videoId}`
  try {
    const res = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(canonical)}&format=json`, {
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) {
      // 401/404 from oEmbed: private, removed, or not embeddable content
      return NextResponse.json({ error: "lookup failed" }, { status: 404 })
    }
    const data = (await res.json()) as { title?: unknown; thumbnail_url?: unknown }
    if (typeof data.title !== "string") {
      return NextResponse.json({ error: "unexpected response" }, { status: 502 })
    }
    return NextResponse.json(
      {
        title: data.title,
        thumbnail_url: typeof data.thumbnail_url === "string" ? data.thumbnail_url : null,
      },
      // Titles don't change — let the browser skip repeat lookups for a day.
      { headers: { "Cache-Control": "public, max-age=86400" } },
    )
  } catch {
    return NextResponse.json({ error: "lookup failed" }, { status: 502 })
  }
}
