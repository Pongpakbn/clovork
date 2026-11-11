// Share-URL → direct-media-URL resolution for custom backgrounds/mascots.

// Object URLs carry no file extension — uploads read back from IndexedDB are
// registered here when their Blob type says video.
const videoBlobUrls = new Set<string>()
export function registerVideoBlobUrl(url: string): void { videoBlobUrls.add(url) }
export function unregisterVideoBlobUrl(url: string): void { videoBlobUrls.delete(url) }

export function isVideoUrl(url: string): boolean {
  return videoBlobUrls.has(url) || /^data:video\//i.test(url) || /\.(mp4|webm)(\?|$)/i.test(url)
}

export function isGifUrl(url: string): boolean {
  return /\.gif(\?|$)/i.test(url)
}

/** Convert share URLs into direct media URLs where possible. */
export function resolveMediaUrl(raw: string): string {
  try {
    const url = new URL(raw)

    // Giphy: giphy.com/gifs/xxx or giphy.com/gifs/name-xxx
    if (url.hostname === "giphy.com" || url.hostname === "www.giphy.com") {
      const parts = url.pathname.split("/").filter(Boolean)
      // /gifs/OuQmhmAAdJFLi or /gifs/username-OuQmhmAAdJFLi — the id is the
      // part after the last dash when a username prefix is present.
      if (parts[0] === "gifs" && parts[1]) {
        const slug = parts[parts.length - 1]
        const id = slug.includes("-") ? slug.split("-").pop()! : slug
        return `https://media.giphy.com/media/${id}/giphy.gif`
      }
    }

    // Tenor: direct .gif links and media.tenor.com URLs work as-is. There is
    // deliberately NO handler for tenor.com/view/... pages — the CDN path
    // can't be derived from a view URL without the Tenor API, and guessing
    // one produces a broken media link. isUnsupportedShareUrl() flags those
    // at save time instead.

    // Imgur: imgur.com/xxx → i.imgur.com/xxx.gif
    if (url.hostname === "imgur.com" || url.hostname === "www.imgur.com") {
      const id = url.pathname.split("/").filter(Boolean)[0]
      if (id && !id.includes(".")) {
        return `https://i.imgur.com/${id}.gif`
      }
    }
  } catch {
    // Not a valid URL, return as-is
  }

  return raw
}

/**
 * True for share pages that can't be resolved to direct media (e.g. Tenor
 * /view/ links) — used to warn at save time instead of failing silently
 * at render time.
 */
export function isUnsupportedShareUrl(raw: string): boolean {
  try {
    const url = new URL(raw)
    return (url.hostname === "tenor.com" || url.hostname === "www.tenor.com")
      && !url.pathname.endsWith(".gif")
  } catch {
    return false
  }
}

/**
 * True for absolute https URLs — the bar for a pasted media link. The UI copy
 * promises "https://" and an http: source on an https page is mixed content,
 * so plain http is rejected here.
 */
export function isValidHttpUrl(raw: string): boolean {
  try {
    const url = new URL(raw)
    return url.protocol === "https:"
  } catch {
    return false
  }
}
