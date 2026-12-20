import { describe, it, expect } from "vitest"
import {
  nextQueueUrl,
  parseYouTubeUrl,
  previousQueueUrl,
  youTubeRadioListId,
  youTubeRefKey,
  youTubeThumbnailUrl,
} from "@/lib/youtube"

describe("parseYouTubeUrl", () => {
  it("parses standard watch links", () => {
    expect(parseYouTubeUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toEqual({
      videoId: "dQw4w9WgXcQ",
    })
    expect(parseYouTubeUrl("https://youtube.com/watch?v=dQw4w9WgXcQ&t=90s")).toEqual({
      videoId: "dQw4w9WgXcQ",
    })
    expect(parseYouTubeUrl("https://m.youtube.com/watch?v=dQw4w9WgXcQ")).toEqual({
      videoId: "dQw4w9WgXcQ",
    })
    expect(parseYouTubeUrl("https://music.youtube.com/watch?v=dQw4w9WgXcQ")).toEqual({
      videoId: "dQw4w9WgXcQ",
    })
  })

  it("parses youtu.be short links", () => {
    expect(parseYouTubeUrl("https://youtu.be/dQw4w9WgXcQ")).toEqual({ videoId: "dQw4w9WgXcQ" })
    expect(parseYouTubeUrl("https://youtu.be/dQw4w9WgXcQ?t=30")).toEqual({ videoId: "dQw4w9WgXcQ" })
  })

  it("parses shorts, live and embed paths", () => {
    expect(parseYouTubeUrl("https://www.youtube.com/shorts/dQw4w9WgXcQ")).toEqual({
      videoId: "dQw4w9WgXcQ",
    })
    expect(parseYouTubeUrl("https://www.youtube.com/live/dQw4w9WgXcQ")).toEqual({
      videoId: "dQw4w9WgXcQ",
    })
    expect(parseYouTubeUrl("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ")).toEqual({
      videoId: "dQw4w9WgXcQ",
    })
  })

  it("parses playlist links and strips auto-generated mixes", () => {
    expect(parseYouTubeUrl("https://www.youtube.com/playlist?list=PL1234567890abcdef")).toEqual({
      playlistId: "PL1234567890abcdef",
    })
    // Radio/mix lists can't be embedded by the IFrame player
    expect(parseYouTubeUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=RDdQw4w9WgXcQ")).toEqual({
      videoId: "dQw4w9WgXcQ",
    })
  })

  it("keeps the chosen video of a playlist link, with index= as a 0-based hint", () => {
    expect(parseYouTubeUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PL1234567890abcdef&index=4")).toEqual({
      videoId: "dQw4w9WgXcQ",
      playlistId: "PL1234567890abcdef",
      index: 3,
    })
    expect(parseYouTubeUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PL1234567890abcdef")).toEqual({
      videoId: "dQw4w9WgXcQ",
      playlistId: "PL1234567890abcdef",
    })
    // A nonsense or out-of-range index is dropped, not trusted
    for (const bad of ["0", "-2", "abc", "1.5", "99999"]) {
      expect(parseYouTubeUrl(`https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PL1234567890abcdef&index=${bad}`)).not.toHaveProperty("index")
    }
    // index= means nothing without a playlist
    expect(parseYouTubeUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ&index=4")).toEqual({ videoId: "dQw4w9WgXcQ" })
  })

  it("rejects non-https and non-YouTube URLs", () => {
    expect(parseYouTubeUrl("http://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBeNull()
    expect(parseYouTubeUrl("https://evil.com/watch?v=dQw4w9WgXcQ")).toBeNull()
    expect(parseYouTubeUrl("https://youtube.evil.com/watch?v=dQw4w9WgXcQ")).toBeNull()
    expect(parseYouTubeUrl("javascript:alert(1)")).toBeNull()
  })

  it("rejects garbage, empty input, and YouTube pages without a video", () => {
    expect(parseYouTubeUrl("")).toBeNull()
    expect(parseYouTubeUrl("   ")).toBeNull()
    expect(parseYouTubeUrl("not a url")).toBeNull()
    expect(parseYouTubeUrl("https://www.youtube.com/")).toBeNull()
    // A v= param that isn't a real video ID shape
    expect(parseYouTubeUrl("https://www.youtube.com/watch?v=short")).toBeNull()
  })
})

describe("youTubeThumbnailUrl", () => {
  it("builds the mqdefault cover url for a video id", () => {
    expect(youTubeThumbnailUrl("dQw4w9WgXcQ")).toBe("https://i.ytimg.com/vi/dQw4w9WgXcQ/mqdefault.jpg")
  })
})

describe("youTubeRefKey", () => {
  it("prefixes video ids with v: and playlists with p:", () => {
    expect(youTubeRefKey("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("v:dQw4w9WgXcQ")
    expect(youTubeRefKey("https://youtu.be/dQw4w9WgXcQ")).toBe("v:dQw4w9WgXcQ")
    expect(youTubeRefKey("https://www.youtube.com/playlist?list=PL1234567890abcdef")).toBe(
      "p:PL1234567890abcdef",
    )
    // A watch link carrying a playlist is the playlist started on that video…
    expect(youTubeRefKey("https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PL1234567890abcdef")).toBe(
      "p:PL1234567890abcdef@dQw4w9WgXcQ",
    )
    // …while a rejected mix list resolves to its video
    expect(youTubeRefKey("https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=RDdQw4w9WgXcQ")).toBe(
      "v:dQw4w9WgXcQ",
    )
  })

  it("returns null for non-YouTube input", () => {
    expect(youTubeRefKey("https://evil.com/watch?v=dQw4w9WgXcQ")).toBeNull()
    expect(youTubeRefKey("")).toBeNull()
  })
})

describe("youTubeRadioListId", () => {
  it("builds the RD mix list id for a seed video", () => {
    expect(youTubeRadioListId("dQw4w9WgXcQ")).toBe("RDdQw4w9WgXcQ")
  })
})

describe("nextQueueUrl", () => {
  // Fixture ids must be 11 chars — parseYouTubeUrl rejects shorter ones
  const main = "https://www.youtube.com/watch?v=MAINVIDEO01"
  const q1 = "https://youtu.be/QUEUEVIDEO1"
  const q2 = "https://www.youtube.com/watch?v=QUEUEVIDEO2"

  it("returns null for a lone main link already playing", () => {
    expect(nextQueueUrl(main, [], "v:MAINVIDEO01")).toBeNull()
  })

  it("returns the main link when nothing is loaded yet", () => {
    expect(nextQueueUrl(main, [], null)).toBe(main)
    expect(nextQueueUrl(main, [q1], null)).toBe(main)
  })

  it("returns null for off-list content (e.g. played from search) instead of looping to the first link", () => {
    expect(nextQueueUrl(main, [], "v:SOMETHINGELSE")).toBeNull()
    expect(nextQueueUrl(main, [q1, q2], "v:SOMETHINGELSE")).toBeNull()
  })

  it("returns null when there is nothing playable at all", () => {
    expect(nextQueueUrl(null, [], null)).toBeNull()
    expect(nextQueueUrl("https://evil.com/watch?v=x", ["also bad"], null)).toBeNull()
  })

  it("walks the queue in order from the main link", () => {
    expect(nextQueueUrl(main, [q1, q2], "v:MAINVIDEO01")).toBe(q1)
    expect(nextQueueUrl(main, [q1, q2], "v:QUEUEVIDEO1")).toBe(q2)
  })

  it("returns null after the last queue entry instead of wrapping", () => {
    expect(nextQueueUrl(main, [q1, q2], "v:QUEUEVIDEO2")).toBeNull()
  })

  it("filters invalid queue entries", () => {
    expect(nextQueueUrl(main, ["https://evil.com/x", q1], "v:MAINVIDEO01")).toBe(q1)
  })

  it("treats the same video under different URL spellings as one entry", () => {
    const dupe = "https://youtu.be/MAINVIDEO01"
    expect(nextQueueUrl(main, [dupe], "v:MAINVIDEO01")).toBeNull()
    expect(nextQueueUrl(main, [dupe, q1], "v:MAINVIDEO01")).toBe(q1)
    expect(nextQueueUrl(main, [q1, dupe], "v:QUEUEVIDEO1")).toBeNull()
  })
})

describe("previousQueueUrl", () => {
  // Fixture ids must be 11 chars — parseYouTubeUrl rejects shorter ones
  const main = "https://www.youtube.com/watch?v=MAINVIDEO01"
  const q1 = "https://youtu.be/QUEUEVIDEO1"
  const q2 = "https://www.youtube.com/watch?v=QUEUEVIDEO2"

  it("returns null for a lone main link already playing", () => {
    expect(previousQueueUrl(main, [], "v:MAINVIDEO01")).toBeNull()
  })

  it("returns the main link when the current key is unknown", () => {
    expect(previousQueueUrl(main, [], "v:SOMETHINGELSE")).toBe(main)
    expect(previousQueueUrl(main, [], null)).toBe(main)
  })

  it("returns null when there is nothing playable at all", () => {
    expect(previousQueueUrl(null, [], null)).toBeNull()
    expect(previousQueueUrl("https://evil.com/watch?v=x", ["also bad"], null)).toBeNull()
  })

  it("returns null on the first link instead of wrapping to the last", () => {
    expect(previousQueueUrl(main, [q1, q2], "v:MAINVIDEO01")).toBeNull()
  })

  it("walks the queue backwards", () => {
    expect(previousQueueUrl(main, [q1, q2], "v:QUEUEVIDEO2")).toBe(q1)
  })

  it("wraps from the first queue entry back to the main link", () => {
    expect(previousQueueUrl(main, [q1, q2], "v:QUEUEVIDEO1")).toBe(main)
  })

  it("filters invalid queue entries", () => {
    expect(previousQueueUrl(main, ["https://evil.com/x", q1], "v:QUEUEVIDEO1")).toBe(main)
  })

  it("treats the same video under different URL spellings as one entry", () => {
    const dupe = "https://youtu.be/MAINVIDEO01"
    expect(previousQueueUrl(main, [dupe], "v:MAINVIDEO01")).toBeNull()
    expect(previousQueueUrl(main, [dupe, q1], "v:MAINVIDEO01")).toBeNull()
    expect(previousQueueUrl(main, [q1, dupe], "v:QUEUEVIDEO1")).toBe(main)
  })
})

describe("parseYouTubeUrl hardening and leniency", () => {
  it("rejects malformed playlist ids and videoseries", () => {
    expect(parseYouTubeUrl("https://www.youtube.com/playlist?list=<script>")).toBeNull()
    expect(parseYouTubeUrl(`https://www.youtube.com/playlist?list=${"a".repeat(300)}`)).toBeNull()
    expect(parseYouTubeUrl("https://www.youtube.com/embed/videoseries")).toBeNull()
  })
  it("accepts real playlist id shapes", () => {
    for (const id of ["PLabcdefghijklmnop", "OLAK5uy_kabcdefghijklm", "UUabcdefghijklmnopqrstuv", "FLabcdefghijklmnopqrstuv"]) {
      expect(parseYouTubeUrl(`https://www.youtube.com/playlist?list=${id}`)).toEqual({ videoId: undefined, playlistId: id })
    }
  })
  it("accepts schemeless links, trailing slashes, /v/ and /e/", () => {
    expect(parseYouTubeUrl("youtu.be/aaaaaaaaaaa")?.videoId).toBe("aaaaaaaaaaa")
    expect(parseYouTubeUrl("https://www.youtube.com/watch/?v=aaaaaaaaaaa")?.videoId).toBe("aaaaaaaaaaa")
    expect(parseYouTubeUrl("https://www.youtube.com/v/aaaaaaaaaaa")?.videoId).toBe("aaaaaaaaaaa")
    expect(parseYouTubeUrl("https://www.youtube.com/e/aaaaaaaaaaa")?.videoId).toBe("aaaaaaaaaaa")
  })
  it("still rejects http://", () => {
    expect(parseYouTubeUrl("http://youtu.be/aaaaaaaaaaa")).toBeNull()
  })
})

import { randomQueueUrl } from "@/lib/youtube"

describe("randomQueueUrl", () => {
  const a = "https://www.youtube.com/watch?v=aaaaaaaaaaa"
  const b = "https://www.youtube.com/watch?v=bbbbbbbbbbb"
  const c = "https://www.youtube.com/watch?v=ccccccccccc"
  it("never picks the loaded track", () => {
    for (const r of [0, 0.4, 0.99]) {
      const u = randomQueueUrl(a, [b, c], "v:aaaaaaaaaaa", () => r)
      expect(u).not.toBe(a)
    }
  })
  it("is null when nothing else exists", () => {
    expect(randomQueueUrl(a, [], "v:aaaaaaaaaaa")).toBeNull()
  })
})
