import { installFakeIndexedDB } from "@/__tests__/fake-indexeddb"
import { describe, it, expect, beforeEach, vi } from "vitest"
import { renderHook, act } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { useSettings } from "@/hooks/use-settings"
import { KEYS } from "@/lib/store/storage"
import { UPLOADED_MEDIA_REF, getUploadedMediaUrl, deleteUploadedMedia } from "@/lib/media-blob-store"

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

describe("useSettings uploadFile", () => {
  beforeEach(async () => {
    localStorage.clear()
    URL.createObjectURL = vi.fn(() => "blob:test/up")
    URL.revokeObjectURL = vi.fn()
    await deleteUploadedMedia()
  })

  it("keeps a >1.5 MB upload in IndexedDB and only a reference in settings", async () => {
    const { result } = renderHook(() => useSettings(), { wrapper: makeWrapper() })
    const file = new File([new Uint8Array(3 * 1024 * 1024)], "bg.mp4", { type: "video/mp4" })
    await act(async () => { await result.current.uploadFile(file) })

    const saved = JSON.parse(localStorage.getItem(KEYS.settings)!)
    expect(saved.backgroundId).toBe("custom")
    expect(saved.customBackgroundUrl).toBe(UPLOADED_MEDIA_REF)
    expect(localStorage.getItem(KEYS.customBackground)).toBeNull()
    expect(await getUploadedMediaUrl()).toBe("blob:test/up")
    expect(result.current.customUrlInput).toBe("")
  })

  it("rejects files over the new 100 MB ceiling", async () => {
    const { result } = renderHook(() => useSettings(), { wrapper: makeWrapper() })
    const file = new File([new Uint8Array(1)], "huge.mp4", { type: "video/mp4" })
    Object.defineProperty(file, "size", { value: 101 * 1024 * 1024 })
    await act(async () => { await result.current.uploadFile(file) })
    expect(localStorage.getItem(KEYS.settings)).toBeNull()
    expect(await getUploadedMediaUrl()).toBeNull()
  })
})
