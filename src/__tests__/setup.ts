import "@testing-library/jest-dom/vitest"

// Mock localStorage for tests
const localStorageStore: Record<string, string> = {}

Object.defineProperty(globalThis, "localStorage", {
  value: {
    getItem: (key: string) => localStorageStore[key] ?? null,
    setItem: (key: string, value: string) => { localStorageStore[key] = value },
    removeItem: (key: string) => { delete localStorageStore[key] },
    clear: () => Object.keys(localStorageStore).forEach(k => delete localStorageStore[k]),
    get length() { return Object.keys(localStorageStore).length },
    key: (i: number) => Object.keys(localStorageStore)[i] ?? null,
  },
  writable: true,
})

// jsdom lacks ResizeObserver — Radix primitives (Slider, used by the sound
// mixer and the now-playing card) instantiate one on mount.
if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
}

// jsdom lacks matchMedia either — the now-playing card's viewport gate queries
// it on mount. Default to matching (desktop) so existing tests see the card;
// a narrow-viewport test overrides this with vi.stubGlobal or its own mock.
if (typeof window !== "undefined" && typeof window.matchMedia !== "function") {
  window.matchMedia = ((query: string) => ({
    matches: query.includes("max-width") ? false : true,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia
}
