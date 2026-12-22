// Uploaded background media (images/videos) lives in IndexedDB as Blobs, one record per file.
// localStorage caps at ~5 MB for the whole origin and stores strings only, so
// a data-URL upload could never be larger than ~1.5 MB. Settings only name the chosen file by its
// ref ("idb:<record key>"); the renderer swaps that for an object URL.

import { registerVideoBlobUrl, unregisterVideoBlobUrl } from "@/lib/media-url"

const REF_PREFIX = "idb:"

/** The ref from when only one upload was kept. Its record key differs from the ref, see keyOf. */
export const LEGACY_UPLOAD_REF = "idb:uploaded-background"
const LEGACY_KEY = "background"

export const isUploadRef = (id: string): boolean => id.startsWith(REF_PREFIX)
const refOf = (key: string): string => (key === LEGACY_KEY ? LEGACY_UPLOAD_REF : REF_PREFIX + key)
const keyOf = (ref: string): string => (ref === LEGACY_UPLOAD_REF ? LEGACY_KEY : ref.slice(REF_PREFIX.length))

export const MAX_UPLOAD_BYTES = 100 * 1024 * 1024

const DB_NAME = "clovork"
const STORE = "media"

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is unavailable"))
      return
    }
    let req: IDBOpenDBRequest
    try {
      req = indexedDB.open(DB_NAME, 1)
    } catch (e) {
      reject(e)
      return
    }
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE)
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error("IndexedDB open failed"))
    req.onblocked = () => reject(new Error("IndexedDB open blocked"))
  })
}

// One short-lived connection per operation — nothing stays open to block a
// factory reset's deleteDatabase. `op` queues its requests and returns how to
// read their result once the transaction is through.
async function run<T>(mode: IDBTransactionMode, op: (store: IDBObjectStore) => () => T): Promise<T> {
  const db = await openDb()
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode)
      const readResult = op(tx.objectStore(STORE))
      // Resolve on tx completion, not request success — a quota failure
      // surfaces as a transaction abort after the request "succeeds".
      tx.oncomplete = () => resolve(readResult())
      tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted"))
      tx.onerror = () => reject(tx.error ?? new Error("IndexedDB transaction failed"))
    })
  } finally {
    db.close()
  }
}

// Every view of a file (page, Focus Mode, settings tile) shares one object URL
// instead of each decoding its own copy of a large video.
const urls = new Map<string, Promise<string | null>>()
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())

const isVideo = (blob: Blob): boolean => blob.type.startsWith("video/")

export interface UploadedMedia {
  ref: string
  name: string
  isVideo: boolean
}

/** Stores a file and returns its ref. */
export async function addUpload(file: Blob): Promise<string> {
  // Time first: records come back sorted by key, so the list stays in upload order.
  const key = `upload-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  await run("readwrite", (s) => {
    s.put(file, key)
    return () => undefined
  })
  notify()
  return refOf(key)
}

export async function deleteUpload(ref: string): Promise<void> {
  await run("readwrite", (s) => {
    s.delete(keyOf(ref))
    return () => undefined
  })
  const url = urls.get(ref)
  urls.delete(ref)
  // Give an in-flight crossfade a moment before the old URL dies.
  setTimeout(async () => {
    const old = await url
    if (!old) return
    URL.revokeObjectURL(old)
    unregisterVideoBlobUrl(old)
  }, 5000)
  notify()
}

/** Every stored upload, oldest first; empty when storage is unavailable. */
export async function listUploads(): Promise<UploadedMedia[]> {
  try {
    return await run("readonly", (s) => {
      const keys = s.getAllKeys()
      const files = s.getAll()
      return () =>
        (keys.result as string[]).map((key, i) => {
          const file = files.result[i] as Blob
          return { ref: refOf(key), name: file instanceof File ? file.name : "Upload", isVideo: isVideo(file) }
        })
    })
  } catch {
    return []
  }
}

/** Object URL for a stored upload, or null when it is gone. */
export function getUploadUrl(ref: string): Promise<string | null> {
  const cached = urls.get(ref)
  if (cached) return cached
  const load = run("readonly", (s) => {
    const file = s.get(keyOf(ref))
    return () => file.result as unknown
  })
    .catch(() => null)
    .then((file) => {
      if (!(file instanceof Blob)) {
        urls.delete(ref) // not found or storage hiccup: look again next time
        return null
      }
      const url = URL.createObjectURL(file)
      if (isVideo(file)) registerVideoBlobUrl(url)
      return url
    })
  urls.set(ref, load)
  return load
}

/** Notified whenever an upload is added or removed in this tab. */
export function subscribeUploads(cb: () => void): () => void {
  listeners.add(cb)
  return () => { listeners.delete(cb) }
}

/** Factory reset: drop the whole database. Best-effort. */
export function deleteMediaDatabase(): void {
  try {
    if (typeof indexedDB !== "undefined") indexedDB.deleteDatabase(DB_NAME)
  } catch {}
}
