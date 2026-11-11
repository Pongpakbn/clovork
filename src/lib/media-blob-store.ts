// Uploaded background media (images/videos) lives in IndexedDB as a Blob.
// localStorage caps at ~5 MB for the whole origin and stores strings only, so
// a data-URL upload could never be larger than ~1.5 MB. Settings keep just the
// UPLOADED_MEDIA_REF sentinel; the renderer swaps it for an object URL.

import { registerVideoBlobUrl, unregisterVideoBlobUrl } from "@/lib/media-url"

/** Value of settings.customBackgroundUrl when the media is in IndexedDB. */
export const UPLOADED_MEDIA_REF = "idb:uploaded-background"

export const MAX_UPLOAD_BYTES = 100 * 1024 * 1024

const DB_NAME = "clovork"
const STORE = "media"
const KEY = "background"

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
// factory reset's deleteDatabase.
async function run<T>(mode: IDBTransactionMode, op: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb()
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode)
      const req = op(tx.objectStore(STORE))
      let result: T
      req.onsuccess = () => { result = req.result }
      // Resolve on tx completion, not request success — a quota failure
      // surfaces as a transaction abort after the request "succeeds".
      tx.oncomplete = () => resolve(result)
      tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted"))
      tx.onerror = () => reject(tx.error ?? new Error("IndexedDB transaction failed"))
    })
  } finally {
    db.close()
  }
}

// Every <AnimatedBackground> on the page shares one object URL instead of
// each decoding its own copy of a large video.
let cachedUrl: string | null = null
let cachedLoad: Promise<string | null> | null = null
const listeners = new Set<() => void>()

function invalidate() {
  const old = cachedUrl
  cachedUrl = null
  cachedLoad = null
  if (old) {
    // Give an in-flight crossfade a moment before the old URL dies.
    setTimeout(() => {
      URL.revokeObjectURL(old)
      unregisterVideoBlobUrl(old)
    }, 5000)
  }
  listeners.forEach((l) => l())
}

export async function putUploadedMedia(blob: Blob): Promise<void> {
  await run("readwrite", (s) => s.put(blob, KEY))
  invalidate()
}

export async function deleteUploadedMedia(): Promise<void> {
  await run("readwrite", (s) => s.delete(KEY))
  invalidate()
}

/** Object URL for the stored upload, or null when there is none. */
export function getUploadedMediaUrl(): Promise<string | null> {
  if (cachedUrl) return Promise.resolve(cachedUrl)
  if (!cachedLoad) {
    const load = run<unknown>("readonly", (s) => s.get(KEY))
      .then((value) => {
        if (!(value instanceof Blob)) return null
        const url = URL.createObjectURL(value)
        if (value.type.startsWith("video/")) registerVideoBlobUrl(url)
        if (cachedLoad === load) cachedUrl = url
        return url
      })
      .catch(() => null)
    cachedLoad = load
  }
  return cachedLoad
}

/** Notified whenever the stored upload is replaced or removed. */
export function subscribeUploadedMedia(cb: () => void): () => void {
  listeners.add(cb)
  return () => { listeners.delete(cb) }
}

/** Factory reset: drop the whole database. Best-effort. */
export function deleteMediaDatabase(): void {
  try {
    if (typeof indexedDB !== "undefined") indexedDB.deleteDatabase(DB_NAME)
  } catch {}
}
