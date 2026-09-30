import { afterEach, describe, expect, it, vi } from "vitest"

import { GET } from "@/app/api/yt-meta/route"

function request(url: string): Request {
  // GET only reads `request.url` — a plain object keeps this independent of
  // whichever fetch globals the test environment provides.
  return { url: `http://localhost/api/yt-meta?url=${encodeURIComponent(url)}` } as Request
}

function oembedResponse(body: unknown, ok = true) {
  return { ok, json: () => Promise.resolve(body) }
}

describe("GET /api/yt-meta", () => {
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
    const res = await GET(request("https://www.youtube.com/playlist?list=PLabc123"))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ title: "Mix", thumbnail_url: null })
    expect(String(spy.mock.calls[0][0])).toContain("playlist%3Flist%3DPLabc123")
  })

  it("maps an upstream miss to 404 and a network failure to 502", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(oembedResponse({}, false))))
    expect((await GET(request("https://youtu.be/QUEUEVIDEO1"))).status).toBe(404)

    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("down"))))
    expect((await GET(request("https://youtu.be/QUEUEVIDEO1"))).status).toBe(502)
  })
})
