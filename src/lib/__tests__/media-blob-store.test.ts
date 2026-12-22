import { installFakeIndexedDB } from "@/__tests__/fake-indexeddb"
import { describe, it, expect, beforeEach, vi } from "vitest"
import {
  LEGACY_UPLOAD_REF,
  addUpload,
  deleteUpload,
  getUploadUrl,
  isUploadRef,
  listUploads,
  subscribeUploads,
} from "@/lib/media-blob-store"
import { isVideoUrl } from "@/lib/media-url"

installFakeIndexedDB()

const image = (name: string) => new File(["x"], name, { type: "image/png" })

let counter = 0
beforeEach(async () => {
  counter = 0
  URL.createObjectURL = vi.fn(() => `blob:test/${++counter}`)
  URL.revokeObjectURL = vi.fn()
  for (const upload of await listUploads()) await deleteUpload(upload.ref)
})

// A record as the version that kept a single upload wrote it
function storeLegacyUpload(file: Blob): Promise<void> {
  return new Promise(resolve => {
    const open = indexedDB.open("clovork", 1)
    open.onupgradeneeded = () => {
      if (!open.result.objectStoreNames.contains("media")) open.result.createObjectStore("media")
    }
    open.onsuccess = () => {
      const tx = open.result.transaction("media", "readwrite")
      tx.objectStore("media").put(file, "background")
      tx.oncomplete = () => resolve()
    }
  })
}

describe("media-blob-store", () => {
  it("gives refs that can't be mistaken for a web URL or a built-in id", async () => {
    const ref = await addUpload(image("a.png"))
    expect(isUploadRef(ref)).toBe(true)
    expect(isUploadRef("https://example.com/a.png")).toBe(false)
    expect(isUploadRef("cozy-room")).toBe(false)
  })

  it("keeps several files side by side, oldest first", async () => {
    const files = [image("a.png"), new File(["x"], "b.mp4", { type: "video/mp4" })]
    vi.spyOn(Date, "now").mockReturnValueOnce(1000).mockReturnValueOnce(2000)
    const first = await addUpload(files[0])
    const second = await addUpload(files[1])
    expect(await listUploads()).toEqual([
      { ref: first, name: "a.png", isVideo: false },
      { ref: second, name: "b.mp4", isVideo: true },
    ])
    expect(await getUploadUrl(first)).not.toBe(await getUploadUrl(second))
  })

  it("stores a blob larger than the old 1.5 MB data-URL cap", async () => {
    const ref = await addUpload(new Blob([new Uint8Array(3 * 1024 * 1024)], { type: "image/png" }))
    expect(isVideoUrl((await getUploadUrl(ref))!)).toBe(false)
  })

  it("registers video blobs so they render in a <video>", async () => {
    const ref = await addUpload(new Blob([new Uint8Array(16)], { type: "video/mp4" }))
    expect(isVideoUrl((await getUploadUrl(ref))!)).toBe(true)
  })

  it("shares one object URL between callers", async () => {
    const ref = await addUpload(image("a.png"))
    const [a, b] = await Promise.all([getUploadUrl(ref), getUploadUrl(ref)])
    expect(a).toBe(b)
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1)
  })

  it("removing one file leaves the others and tells subscribers", async () => {
    const gone = await addUpload(image("a.png"))
    const kept = await addUpload(image("b.png"))
    const changed = vi.fn()
    const unsubscribe = subscribeUploads(changed)
    await deleteUpload(gone)
    expect(changed).toHaveBeenCalledTimes(1)
    expect(await getUploadUrl(gone)).toBeNull()
    expect((await listUploads()).map(u => u.ref)).toEqual([kept])
    unsubscribe()
  })

  it("still lists, shows and removes a file uploaded before several were supported", async () => {
    await storeLegacyUpload(image("old.png"))
    expect(await listUploads()).toEqual([{ ref: LEGACY_UPLOAD_REF, name: "old.png", isVideo: false }])
    expect(await getUploadUrl(LEGACY_UPLOAD_REF)).not.toBeNull()
    await deleteUpload(LEGACY_UPLOAD_REF)
    expect(await listUploads()).toEqual([])
  })
})
