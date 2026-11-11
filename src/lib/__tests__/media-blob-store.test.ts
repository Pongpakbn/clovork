import { installFakeIndexedDB } from "@/__tests__/fake-indexeddb"
import { describe, it, expect, beforeEach, vi } from "vitest"
import {
  UPLOADED_MEDIA_REF,
  putUploadedMedia,
  deleteUploadedMedia,
  getUploadedMediaUrl,
  subscribeUploadedMedia,
} from "@/lib/media-blob-store"
import { isVideoUrl } from "@/lib/media-url"

installFakeIndexedDB()

let counter = 0
beforeEach(async () => {
  counter = 0
  URL.createObjectURL = vi.fn(() => `blob:test/${++counter}`)
  URL.revokeObjectURL = vi.fn()
  await deleteUploadedMedia()
})

describe("media-blob-store", () => {
  it("uses a sentinel that can't be mistaken for a web URL", () => {
    expect(UPLOADED_MEDIA_REF.startsWith("idb:")).toBe(true)
  })

  it("returns null when nothing is stored", async () => {
    expect(await getUploadedMediaUrl()).toBeNull()
  })

  it("stores a blob larger than the old 1.5 MB data-URL cap and serves an object URL", async () => {
    const big = new Blob([new Uint8Array(3 * 1024 * 1024)], { type: "image/png" })
    await putUploadedMedia(big)
    const url = await getUploadedMediaUrl()
    expect(url).toBe("blob:test/1")
    expect(isVideoUrl(url!)).toBe(false)
  })

  it("registers video blobs so they render in a <video>", async () => {
    await putUploadedMedia(new Blob([new Uint8Array(16)], { type: "video/mp4" }))
    const url = await getUploadedMediaUrl()
    expect(isVideoUrl(url!)).toBe(true)
  })

  it("shares one object URL between callers", async () => {
    await putUploadedMedia(new Blob(["x"], { type: "image/png" }))
    const [a, b] = await Promise.all([getUploadedMediaUrl(), getUploadedMediaUrl()])
    expect(a).toBe(b)
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1)
  })

  it("notifies subscribers on replace and delete, and serves the new blob", async () => {
    const cb = vi.fn()
    const unsubscribe = subscribeUploadedMedia(cb)
    await putUploadedMedia(new Blob(["a"], { type: "image/png" }))
    const first = await getUploadedMediaUrl()
    await putUploadedMedia(new Blob(["b"], { type: "image/png" }))
    const second = await getUploadedMediaUrl()
    expect(second).not.toBe(first)
    await deleteUploadedMedia()
    expect(await getUploadedMediaUrl()).toBeNull()
    expect(cb).toHaveBeenCalledTimes(3)
    unsubscribe()
  })
})
