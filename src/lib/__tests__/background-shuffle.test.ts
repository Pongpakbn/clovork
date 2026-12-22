import { installFakeIndexedDB } from "@/__tests__/fake-indexeddb"
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest"
import { renderHook, act, cleanup } from "@testing-library/react"
import { drawBackground, replaceRemovedPick, useShuffledBackground } from "@/lib/background-shuffle"
import { addUpload, deleteUpload, isUploadRef, listUploads } from "@/lib/media-blob-store"

installFakeIndexedDB()

let online = true
let requested: string[] = []
class FakeImage {
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  set src(url: string) {
    requested.push(url)
    // Uploads come from this browser, so they load offline too
    const loads = online || url.startsWith("blob:")
    setTimeout(() => (loads ? this.onload?.() : this.onerror?.()), 0)
  }
}

const video = (name: string) => new File(["x"], name, { type: "video/mp4" })
const current = () => renderHook(() => useShuffledBackground()).result.current
const draw = (source: "all" | "builtin" | "uploads") => act(() => drawBackground(source))

beforeEach(async () => {
  online = true
  requested = []
  let n = 0
  URL.createObjectURL = vi.fn(() => `blob:test/${++n}`)
  URL.revokeObjectURL = vi.fn()
  vi.stubGlobal("Image", FakeImage)
  for (const upload of await listUploads()) await deleteUpload(upload.ref)
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe("drawBackground", () => {
  it("never draws the same background twice in a row", async () => {
    for (let i = 0; i < 40; i++) {
      const before = current()
      await draw("builtin")
      expect(current()).not.toBe(before)
      expect(current()).not.toBe("none")
    }
  })

  it("draws only from the uploads when asked to", async () => {
    const refs = [await addUpload(video("a.mp4")), await addUpload(video("b.mp4"))]
    const seen = new Set<string | null>()
    for (let i = 0; i < 6; i++) {
      await draw("uploads")
      seen.add(current())
    }
    expect([...seen].sort()).toEqual([...refs].sort())
  })

  it("uses the built-in ones while nothing is uploaded, rather than a blank page", async () => {
    await draw("uploads")
    expect(isUploadRef(current()!)).toBe(false)
  })

  it("keeps the current background when nothing else can load", async () => {
    await draw("builtin")
    const before = current()
    online = false
    await draw("builtin")
    expect(current()).toBe(before)
  })

  it("falls through to an upload when offline", async () => {
    const ref = await addUpload(video("a.mp4"))
    online = false
    await draw("all")
    expect(current()).toBe(ref)
  })

  it("the newest of two overlapping draws wins", async () => {
    const ref = await addUpload(video("a.mp4"))
    await act(async () => {
      await Promise.all([drawBackground("builtin"), drawBackground("uploads")])
    })
    expect(current()).toBe(ref)
  })
})

describe("replaceRemovedPick", () => {
  it("draws again only when the file on screen is the one removed", async () => {
    const a = await addUpload(video("a.mp4"))
    const b = await addUpload(video("b.mp4"))
    await draw("uploads")
    const shown = current()!
    const other = shown === a ? b : a
    await act(() => replaceRemovedPick("uploads"))
    expect(current()).toBe(shown)
    await deleteUpload(shown)
    await act(() => replaceRemovedPick("uploads"))
    expect(current()).toBe(other)
  })
})
