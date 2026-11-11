import { describe, it, expect } from "vitest"
import { resolveMediaUrl, isUnsupportedShareUrl, isVideoUrl, isGifUrl, isValidHttpUrl } from "@/lib/media-url"

describe("resolveMediaUrl", () => {
  it("resolves giphy share URLs to direct media", () => {
    expect(resolveMediaUrl("https://giphy.com/gifs/OuQmhmAAdJFLi"))
      .toBe("https://media.giphy.com/media/OuQmhmAAdJFLi/giphy.gif")
    expect(resolveMediaUrl("https://giphy.com/gifs/username-OuQmhmAAdJFLi"))
      .toBe("https://media.giphy.com/media/OuQmhmAAdJFLi/giphy.gif")
  })

  it("resolves imgur page URLs to direct gif media", () => {
    expect(resolveMediaUrl("https://imgur.com/abc123"))
      .toBe("https://i.imgur.com/abc123.gif")
  })

  it("passes direct media URLs through untouched", () => {
    expect(resolveMediaUrl("https://media.tenor.com/xYz123/some.gif"))
      .toBe("https://media.tenor.com/xYz123/some.gif")
    expect(resolveMediaUrl("https://tenor.com/view/whatever.gif"))
      .toBe("https://tenor.com/view/whatever.gif")
  })

  it("never fabricates a media URL for a tenor view page", () => {
    const view = "https://tenor.com/view/happy-cat-1234567890"
    // The URL must come back unchanged — no guessed media.tenor.com path.
    expect(resolveMediaUrl(view)).toBe(view)
  })

  it("returns non-URLs as-is", () => {
    expect(resolveMediaUrl("not a url")).toBe("not a url")
  })
})

describe("isUnsupportedShareUrl", () => {
  it("flags tenor view pages", () => {
    expect(isUnsupportedShareUrl("https://tenor.com/view/happy-cat-1234567890")).toBe(true)
    expect(isUnsupportedShareUrl("https://www.tenor.com/view/x-1")).toBe(true)
  })

  it("does not flag direct tenor gif links", () => {
    expect(isUnsupportedShareUrl("https://tenor.com/view/x.gif")).toBe(false)
    expect(isUnsupportedShareUrl("https://media.tenor.com/a/b.gif")).toBe(false)
  })

  it("does not flag other hosts or invalid input", () => {
    expect(isUnsupportedShareUrl("https://imgur.com/abc")).toBe(false)
    expect(isUnsupportedShareUrl("https://giphy.com/gifs/x")).toBe(false)
    expect(isUnsupportedShareUrl("not a url")).toBe(false)
  })
})

describe("isValidHttpUrl", () => {
  it("accepts absolute https URLs", () => {
    expect(isValidHttpUrl("https://example.com/cat.gif")).toBe(true)
    expect(isValidHttpUrl("https://media.giphy.com/media/x/giphy.gif")).toBe(true)
  })

  it("rejects plain http — the UI copy promises https:// and http media is mixed content", () => {
    expect(isValidHttpUrl("http://example.com/video.mp4")).toBe(false)
  })

  it("rejects non-URL text and empty input", () => {
    expect(isValidHttpUrl("not a url")).toBe(false)
    expect(isValidHttpUrl("")).toBe(false)
    expect(isValidHttpUrl("cat.gif")).toBe(false)
  })

  it("rejects non-http protocols", () => {
    expect(isValidHttpUrl("javascript:alert(1)")).toBe(false)
    expect(isValidHttpUrl("data:image/png;base64,xxx")).toBe(false)
    expect(isValidHttpUrl("ftp://example.com/cat.gif")).toBe(false)
  })
})

describe("isVideoUrl / isGifUrl", () => {
  it("detects video extensions", () => {
    expect(isVideoUrl("https://x.com/a.mp4")).toBe(true)
    expect(isVideoUrl("https://x.com/a.webm")).toBe(true)
    expect(isVideoUrl("https://x.com/a.mp4?t=1")).toBe(true)
    expect(isVideoUrl("https://x.com/a.gif")).toBe(false)
    expect(isVideoUrl("data:video/mp4;base64,AAAA")).toBe(true)
    expect(isVideoUrl("data:image/png;base64,AAAA")).toBe(false)
  })

  it("detects gif extensions", () => {
    expect(isGifUrl("https://x.com/a.gif")).toBe(true)
    expect(isGifUrl("https://x.com/a.gif?v=2")).toBe(true)
    expect(isGifUrl("https://x.com/a.png")).toBe(false)
  })
})
