import "@testing-library/jest-dom/vitest"

// Provide required env vars for server-side modules imported during tests
process.env.AUTH_SECRET ??= "test-auth-secret-that-is-at-least-32-characters-long"
process.env.DATABASE_URL ??= "postgresql://poromodo:poromodo@localhost:5432/poromodo"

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
