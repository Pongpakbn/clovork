// The background currently drawn by the shuffle. Module-level because the page and Focus Mode each
// render their own background and must show the same one.
import { useSyncExternalStore } from "react"
import { BUILT_IN_BACKGROUNDS, type ShuffleSource } from "@/lib/backgrounds"
import { getUploadUrl, isUploadRef, listUploads } from "@/lib/media-blob-store"
import { isVideoUrl } from "@/lib/media-url"

const BUILT_IN_IDS = BUILT_IN_BACKGROUNDS.filter(bg => bg.url).map(bg => bg.id)

let pick: string | null = null
let latestDraw = 0
const listeners = new Set<() => void>()

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** The drawn background: a built-in id or an upload ref; null until the first one has loaded. */
export function useShuffledBackground(): string | null {
  return useSyncExternalStore(subscribe, () => pick, () => null)
}

function inRandomOrder<T>(items: T[]): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

const imageLoads = (url: string): Promise<boolean> =>
  new Promise(resolve => {
    const image = new Image()
    image.onload = () => resolve(true)
    image.onerror = () => resolve(false)
    image.src = url
  })

async function isReady(id: string): Promise<boolean> {
  const url = isUploadRef(id) ? await getUploadUrl(id) : BUILT_IN_BACKGROUNDS.find(bg => bg.id === id)?.url
  if (!url) return false
  return isVideoUrl(url) || imageLoads(url)
}

/**
 * Draw another background, never the current one again. It is loaded before the switch, so the old
 * one stays up instead of a half-painted picture, and one that can't load (offline) is passed over.
 */
export async function drawBackground(source: ShuffleSource): Promise<void> {
  const draw = ++latestDraw
  const uploads = source === "builtin" ? [] : (await listUploads()).map(upload => upload.ref)
  // "My uploads" with nothing uploaded yet would leave the page blank.
  const onlyUploads = source === "uploads" && uploads.length > 0
  const pool = onlyUploads ? uploads : [...BUILT_IN_IDS, ...uploads]
  for (const id of inRandomOrder(pool.filter(id => id !== pick))) {
    const ready = await isReady(id)
    if (draw !== latestDraw) return // a newer draw took over
    if (!ready) continue
    pick = id
    listeners.forEach(l => l())
    return
  }
}

/** Draw again if the background on screen was an upload that has just been removed. */
export async function replaceRemovedPick(source: ShuffleSource): Promise<void> {
  if (!pick || !isUploadRef(pick)) return
  const uploads = await listUploads()
  if (!uploads.some(upload => upload.ref === pick)) await drawBackground(source)
}
