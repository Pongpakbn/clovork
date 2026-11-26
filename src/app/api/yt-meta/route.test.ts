import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

let GET: typeof import("@/app/api/yt-meta/route").GET

function request(url: string): Request {
  // GET only reads `request.url` — a plain object keeps this independent of
  // whichever fetch globals the test environment provides.
  return { url: `http://localhost/api/yt-meta?url=${encodeURIComponent(url)}` } as Request
}

function oembedResponse(body: unknown, ok = true, status = ok ? 200 : 404) {
  return { ok, status, json: () => Promise.resolve(body) }
}

describe("GET /api/yt-meta", () => {
  // Fresh module per test: the route keeps a cache and rate-limit in memory
  beforeEach(async () => {
    vi.resetModules()
    GET = (await import("@/app/api/yt-meta/route")).GET
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("rejects a non-YouTube link without calling oEmbed", async () => {
    const spy = vi.fn()
    vi.stubGlobal("fetch", spy)
    const res = await GET(request("https://example.com/video"))
    expect(res.status).toBe(400)
    expect(spy).not.toHaveBeenCalled()
  })

  it("proxies a video's title and thumbnail", async () => {
    const spy = vi.fn((_url: unknown) =>
      Promise.resolve(oembedResponse({ title: "Queue Video", thumbnail_url: "https://i.ytimg.com/vi/x/mqdefault.jpg" })),
    )
    vi.stubGlobal("fetch", spy)
    const res = await GET(request("https://youtu.be/QUEUEVIDEO1"))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({
      title: "Queue Video",
      thumbnail_url: "https://i.ytimg.com/vi/x/mqdefault.jpg",
    })
    // The upstream URL is rebuilt from the parsed id — the raw link never reaches fetch
    expect(String(spy.mock.calls[0][0])).toContain("watch%3Fv%3DQUEUEVIDEO1")
  })

  it("accepts a playlist link and rebuilds it as a playlist URL", async () => {
    const spy = vi.fn((_url: unknown) => Promise.resolve(oembedResponse({ title: "Mix", thumbnail_url: null })))
    vi.stubGlobal("fetch", spy)
    const res = await GET(request("https://www.youtube.com/playlist?list=PLabc1234567"))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ title: "Mix", thumbnail_url: null })
    expect(String(spy.mock.calls[0][0])).toContain("playlist%3Flist%3DPLabc1234567")
  })

  it("maps an upstream miss to 404 and a network failure to 502", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(oembedResponse({}, false))))
    expect((await GET(request("https://youtu.be/QUEUEVIDEO1"))).status).toBe(404)

    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("down"))))
    expect((await GET(request("https://youtu.be/QUEUEVIDEO2"))).status).toBe(502)
  })

  it("serves repeat lookups from the cache", async () => {
    const spy = vi.fn(() => Promise.resolve(oembedResponse({ title: "T", thumbnail_url: null })))
    vi.stubGlobal("fetch", spy)
    await GET(request("https://youtu.be/CACHEVIDEO1"))
    const res = await GET(request("https://www.youtube.com/watch?v=CACHEVIDEO1"))
    expect(res.status).toBe(200)
    expect(spy).toHaveBeenCalledTimes(1)
  })

  it("answers 429 past the per-IP quota", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(oembedResponse({ title: "T" }))))
    let last = 200
    for (let i = 0; i < 31; i++) {
      last = (await GET(request(`https://youtu.be/RATEVIDEO${String(i).padStart(2, "0")}`))).status
    }
    expect(last).toBe(429)
  })

  it("keys the quota on the proxy-appended address, not a spoofed first hop", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(oembedResponse({ title: "T" }))))
    const from = (i: number, xff: string) => ({
      url: `http://localhost/api/yt-meta?url=${encodeURIComponent(`https://youtu.be/SPOOFVID${String(i).padStart(3, "0")}`)}`,
      headers: new Headers({ "x-forwarded-for": xff }),
    }) as Request
    let last = 200
    // Rotating the client-supplied first entry doesn't buy a fresh quota
    for (let i = 0; i < 31; i++) last = (await GET(from(i, `10.0.0.${i}, 203.0.113.7`))).status
    expect(last).toBe(429)
    // A different real client still gets through
    expect((await GET(from(99, "198.51.100.2"))).status).toBe(200)
  })

  it("caps total upstream lookups across all clients", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(oembedResponse({ title: "T" }))))
    const from = (i: number) => ({
      url: `http://localhost/api/yt-meta?url=${encodeURIComponent(`https://youtu.be/GLOBALV${String(i).padStart(4, "0")}`)}`,
      headers: new Headers({ "x-real-ip": `198.51.${Math.floor(i / 20)}.${i % 20}` }),
    }) as Request
    const statuses: number[] = []
    for (let i = 0; i < 301; i++) statuses.push((await GET(from(i))).status)
    expect(statuses.slice(0, 300).every(s => s === 200)).toBe(true)
    expect(statuses[300]).toBe(429)
  })

  it("reads the title from the embed html when oEmbed sends no title (live streams)", async () => {
    // Shape YouTube returns for e.g. a lofi live stream: no title, no thumbnail, only the iframe html.
    const html = '<iframe width="200" src="https://www.youtube.com/embed/LIVESTREAM1" title="lofi &amp; chill &quot;radio&quot; &#128218;"></iframe>'
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(oembedResponse({ type: "video", version: "1.0", html }))))
    const res = await GET(request("https://www.youtube.com/watch?v=LIVESTREAM1"))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({
      title: 'lofi & chill "radio" 📚',
      thumbnail_url: "https://i.ytimg.com/vi/LIVESTREAM1/mqdefault.jpg",
    })
    expect(res.headers.get("Cache-Control")).toContain("s-maxage=86400")
  })

  it("caches a title-less answer as a miss instead of failing on every lookup", async () => {
    const spy = vi.fn(() => Promise.resolve(oembedResponse({ type: "video", version: "1.0" })))
    vi.stubGlobal("fetch", spy)
    expect((await GET(request("https://youtu.be/NOTITLEVID1"))).status).toBe(404)
    expect((await GET(request("https://youtu.be/NOTITLEVID1"))).status).toBe(404)
    expect(spy).toHaveBeenCalledTimes(1)
  })

  it("maps upstream 429 to 503 and doesn't cache it", async () => {
    const spy = vi.fn(() => Promise.resolve({ ok: false, status: 429, json: () => Promise.resolve({}) }))
    vi.stubGlobal("fetch", spy)
    expect((await GET(request("https://youtu.be/UPSTREAM429"))).status).toBe(503)
    await GET(request("https://youtu.be/UPSTREAM429"))
    expect(spy).toHaveBeenCalledTimes(2)
  })
})
