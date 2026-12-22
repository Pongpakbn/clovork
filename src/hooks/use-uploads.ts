import { useEffect, useState } from "react"
import { getUploadUrl, listUploads, subscribeUploads, type UploadedMedia } from "@/lib/media-blob-store"

/** The uploaded backgrounds with a URL to preview each, kept current as files come and go. */
export function useUploads(): (UploadedMedia & { url: string | null })[] {
  const [uploads, setUploads] = useState<(UploadedMedia & { url: string | null })[]>([])
  useEffect(() => {
    let latest = 0
    const load = async () => {
      const request = ++latest
      const found = await listUploads()
      const withUrls = await Promise.all(found.map(async upload => ({ ...upload, url: await getUploadUrl(upload.ref) })))
      if (request === latest) setUploads(withUrls)
    }
    load()
    const unsubscribe = subscribeUploads(load)
    return () => {
      latest = -1
      unsubscribe()
    }
  }, [])
  return uploads
}
