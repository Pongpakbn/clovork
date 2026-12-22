// Minimal in-memory IndexedDB for tests. Unlike fake-indexeddb it keeps values
// by reference, so Blobs survive the round trip the way they do in a browser.

type Handler = (() => void) | null

function later(fn: () => void) {
  setTimeout(fn, 0)
}

export function installFakeIndexedDB() {
  const stores = new Map<string, Map<string, unknown>>()

  const makeStore = (data: Map<string, unknown>, onWrite: () => void) => ({
    put(value: unknown, key: string) {
      return request(() => { data.set(key, value); onWrite(); return key })
    },
    delete(key: string) {
      return request(() => { data.delete(key); onWrite(); return undefined })
    },
    get(key: string) {
      return request(() => data.get(key))
    },
    // Records come back sorted by key, like the real thing
    getAllKeys() {
      return request(() => [...data.keys()].sort())
    },
    getAll() {
      return request(() => [...data.keys()].sort().map(key => data.get(key)))
    },
  })

  function request<T>(op: () => T) {
    const req = { result: undefined as T, error: null, onsuccess: null as Handler, onerror: null as Handler }
    later(() => { req.result = op(); req.onsuccess?.() })
    return req
  }

  const fake = {
    open() {
      const req = {
        result: null as unknown,
        error: null,
        onupgradeneeded: null as Handler,
        onsuccess: null as Handler,
        onerror: null as Handler,
        onblocked: null as Handler,
      }
      later(() => {
        const db = {
          objectStoreNames: { contains: (n: string) => stores.has(n) },
          createObjectStore(n: string) { stores.set(n, new Map()) },
          transaction(name: string) {
            const tx = { error: null, oncomplete: null as Handler, onabort: null as Handler, onerror: null as Handler,
              objectStore: () => makeStore(stores.get(name)!, () => {}) }
            // Complete once the queued request callbacks have run.
            later(() => later(() => tx.oncomplete?.()))
            return tx
          },
          close() {},
        }
        req.result = db
        req.onupgradeneeded?.()
        req.onsuccess?.()
      })
      return req
    },
    deleteDatabase() { stores.clear(); return request(() => undefined) },
  }

  Object.defineProperty(globalThis, "indexedDB", { value: fake, configurable: true, writable: true })
  return { reset: () => stores.clear() }
}
