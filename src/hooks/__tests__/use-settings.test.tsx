import { installFakeIndexedDB } from "@/__tests__/fake-indexeddb"
import { describe, it, expect, beforeEach, vi } from "vitest"
import { renderHook, act, waitFor } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { useSettings } from "@/hooks/use-settings"
import { KEYS } from "@/lib/store/storage"
import { addUpload, deleteUpload, listUploads } from "@/lib/media-blob-store"
import { DEFAULT_SETTINGS } from "@/lib/defaults"

installFakeIndexedDB()

function makeWrapper() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  })
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  }
}

describe("useSettings debounced-write flush on unmount", () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it("flushes a pending sound-volume write when the component unmounts mid-debounce", () => {
    const { result, unmount } = renderHook(() => useSettings(), { wrapper: makeWrapper() })

    act(() => { result.current.setSoundVolume("rain", 42) })
    // Debounce window — nothing written yet
    const before = localStorage.getItem(KEYS.settings)
    expect(before === null || JSON.parse(before).rainVolume === undefined).toBe(true)

    // Closing the settings drawer unmounts the hook before the 500ms timer
    // fires — the pending value must still land in storage
    unmount()
    expect(JSON.parse(localStorage.getItem(KEYS.settings)!).rainVolume).toBe(42)
  })

  it("flushes a pending duration group as one patch on unmount", () => {
    const { result, unmount } = renderHook(() => useSettings(), { wrapper: makeWrapper() })

    act(() => {
      result.current.setDurationValues({ workDuration: 45, shortBreakDuration: 8 })
    })

    unmount()
    const saved = JSON.parse(localStorage.getItem(KEYS.settings)!)
    expect(saved.workDuration).toBe(45)
    expect(saved.shortBreakDuration).toBe(8)
  })

  it("persists both sliders when two different keys change inside one debounce window", () => {
    vi.useFakeTimers()
    try {
      const { result } = renderHook(() => useSettings(), { wrapper: makeWrapper() })
      act(() => { result.current.setDurationValues({ workDuration: 45 }) })
      act(() => { vi.advanceTimersByTime(200) })
      act(() => { result.current.setDurationValues({ shortBreakDuration: 8 }) })
      act(() => { vi.advanceTimersByTime(600) })
      const saved = JSON.parse(localStorage.getItem(KEYS.settings)!)
      expect(saved.workDuration).toBe(45)
      expect(saved.shortBreakDuration).toBe(8)
    } finally {
      vi.useRealTimers()
    }
  })

  it("writes through normally when the debounce completes (no unmount)", () => {
    vi.useFakeTimers()
    try {
      const { result } = renderHook(() => useSettings(), { wrapper: makeWrapper() })
      act(() => { result.current.setSoundVolume("fire", 30) })
      expect(localStorage.getItem(KEYS.settings)).toBeNull()
      act(() => { vi.advanceTimersByTime(600) })
      expect(JSON.parse(localStorage.getItem(KEYS.settings)!).fireVolume).toBe(30)
    } finally {
      vi.useRealTimers()
    }
  })
})

describe("useSettings background uploads", () => {
  const video = (name: string, bytes = 1) => new File([new Uint8Array(bytes)], name, { type: "video/mp4" })
  const saved = () => JSON.parse(localStorage.getItem(KEYS.settings)!)
  const chooseBackground = (id: string) => localStorage.setItem(KEYS.settings, JSON.stringify({ backgroundId: id }))
  // Settings arrive async; act only once the hook has them
  const openSettings = async (backgroundId: string) => {
    const { result } = renderHook(() => useSettings(), { wrapper: makeWrapper() })
    await waitFor(() => expect(result.current.backgroundId).toBe(backgroundId))
    return result
  }

  beforeEach(async () => {
    localStorage.clear()
    URL.createObjectURL = vi.fn(() => "blob:test/up")
    URL.revokeObjectURL = vi.fn()
    for (const upload of await listUploads()) await deleteUpload(upload.ref)
  })

  it("keeps every file in IndexedDB and shows the newest", async () => {
    const result = await openSettings(DEFAULT_SETTINGS.backgroundId)
    await act(() => result.current.uploadFiles([video("a.mp4", 3 * 1024 * 1024), video("b.mp4")]))
    const uploads = await listUploads()
    expect(uploads.map(u => u.name).sort()).toEqual(["a.mp4", "b.mp4"])
    expect(saved().backgroundId).toBe(uploads.find(u => u.name === "b.mp4")!.ref)
    expect(localStorage.getItem(KEYS.customBackground)).toBeNull()
  })

  it("uploading while shuffling keeps the shuffle on", async () => {
    chooseBackground("shuffle")
    const result = await openSettings("shuffle")
    await act(() => result.current.uploadFiles([video("a.mp4")]))
    expect(await listUploads()).toHaveLength(1)
    expect(saved().backgroundId).toBe("shuffle")
  })

  it("skips files that are too large or not a picture or video, and keeps the rest", async () => {
    const huge = video("huge.mp4")
    Object.defineProperty(huge, "size", { value: 101 * 1024 * 1024 })
    const page = new File(["<p>"], "page.html", { type: "text/html" })
    const result = await openSettings(DEFAULT_SETTINGS.backgroundId)
    await act(() => result.current.uploadFiles([video("ok.mp4"), huge, page]))
    expect((await listUploads()).map(u => u.name)).toEqual(["ok.mp4"])
  })

  it("removing the file in use goes back to the default background", async () => {
    const ref = await addUpload(video("a.mp4"))
    chooseBackground(ref)
    const result = await openSettings(ref)
    await act(() => result.current.removeUpload(ref))
    expect(await listUploads()).toEqual([])
    expect(saved().backgroundId).toBe(DEFAULT_SETTINGS.backgroundId)
  })
})
