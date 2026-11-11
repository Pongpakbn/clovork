"use client"

import { useEffect, useState } from "react"
import Image from "next/image"
import { useReducedMotion } from "framer-motion"
import { isVideoUrl, isGifUrl, resolveMediaUrl } from "@/lib/media-url"
import { UPLOADED_MEDIA_REF, getUploadedMediaUrl, subscribeUploadedMedia } from "@/lib/media-blob-store"

// settings.customBackgroundUrl holds a sentinel when the upload lives in
// IndexedDB — swap it for the Blob's object URL (kept in sync with re-uploads).
function useUploadedMediaUrl(rawUrl: string | null | undefined): string | null {
  const isRef = rawUrl === UPLOADED_MEDIA_REF
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!isRef) return
    let alive = true
    const load = () => { getUploadedMediaUrl().then((u) => { if (alive) setUrl(u) }) }
    load()
    const unsubscribe = subscribeUploadedMedia(load)
    return () => { alive = false; unsubscribe() }
  }, [isRef])
  return isRef ? url : null
}

export interface BackgroundOption {
  id: string
  name: string
  thumbnail: string
  url: string
}

export const BUILT_IN_BACKGROUNDS: BackgroundOption[] = [
  {
    id: "none",
    name: "None",
    thumbnail: "",
    url: "",
  },
  { 
    id: "cozy-room",
    name: "Cozy Room",
    thumbnail: "https://images.unsplash.com/photo-1513694203232-719a280e022f?w=400&q=60",
    url: "https://images.unsplash.com/photo-1513694203232-719a280e022f?w=1920&q=80",
  },
  {
    id: "rain-window",
    name: "Rainy Window",
    thumbnail: "https://images.unsplash.com/photo-1501691223387-dd0500403074?w=400&q=60",
    url: "https://images.unsplash.com/photo-1501691223387-dd0500403074?w=1920&q=80",
  },
  {
    id: "night-lamp",
    name: "Night Lamp",
    thumbnail: "https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?w=400&q=60",
    url: "https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?w=1920&q=80",
  },
  {
    id: "mountain-fog",
    name: "Mountain Fog",
    thumbnail: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400&q=60",
    url: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1920&q=80",
  },
  {
    id: "ocean-sunset",
    name: "Ocean Sunset",
    thumbnail: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=400&q=60",
    url: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1920&q=80",
  },
  {
    id: "forest-path",
    name: "Forest Path",
    thumbnail: "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=400&q=60",
    url: "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=1920&q=80",
  },
  {
    id: "cafe",
    name: "Coffee Shop",
    thumbnail: "https://images.unsplash.com/photo-1554118811-1e0d58224f24?w=400&q=60",
    url: "https://images.unsplash.com/photo-1554118811-1e0d58224f24?w=1920&q=80",
  },
  {
    id: "starry-sky",
    name: "Starry Sky",
    thumbnail: "https://images.unsplash.com/photo-1736231166624-7dffe85dd8ab?w=400&q=60",
    url: "https://images.unsplash.com/photo-1736231166624-7dffe85dd8ab?w=1920&q=80",
  },
  {
    id: "autumn-study",
    name: "Autumn Study",
    thumbnail: "https://images.unsplash.com/photo-1759691398226-38861ae9999d?w=400&q=60",
    url: "https://images.unsplash.com/photo-1759691398226-38861ae9999d?w=1920&q=80",
  },
  {
    id: "book-coffee",
    name: "Book & Coffee",
    thumbnail: "https://images.unsplash.com/photo-1519682577862-22b62b24e493?w=400&q=60",
    url: "https://images.unsplash.com/photo-1519682577862-22b62b24e493?w=1920&q=80",
  },
  {
    id: "library",
    name: "Library",
    thumbnail: "https://images.unsplash.com/photo-1507842217343-583bb7270b66?w=400&q=60",
    url: "https://images.unsplash.com/photo-1507842217343-583bb7270b66?w=1920&q=80",
  },
]

interface AnimatedBackgroundProps {
  backgroundId: string | null | undefined
  customUrl?: string | null
  isRunning?: boolean
  className?: string
}

export function AnimatedBackground({ backgroundId, customUrl, isRunning, className }: AnimatedBackgroundProps) {
  const isNone = !backgroundId || backgroundId === "none"
  const isCustom = backgroundId === "custom"
  const rawUrl = isCustom ? customUrl : BUILT_IN_BACKGROUNDS.find(b => b.id === backgroundId)?.url
  const uploadedUrl = useUploadedMediaUrl(isCustom ? customUrl : null)
  const mediaUrl = rawUrl === UPLOADED_MEDIA_REF
    ? uploadedUrl ?? undefined
    : rawUrl ? resolveMediaUrl(rawUrl) : undefined

  const loadedUrl = mediaUrl ?? null
  const [prevLoadedUrl, setPrevLoadedUrl] = useState<string | null>(null)
  const [prevUrl, setPrevUrl] = useState<string | null>(null)
  // Crossfade: CSS transitions don't run on mount, so a layer rendered
  // directly at its target opacity pops in. Mount at 0 instead, then bump to
  // the target after a double requestAnimationFrame (one frame past paint) —
  // the old layer fades out while the new one fades in.
  const [enteredUrl, setEnteredUrl] = useState<string | null>(null)
  const reduceMotion = useReducedMotion() ?? false

  if (loadedUrl !== prevLoadedUrl) {
    setPrevUrl(prevLoadedUrl)
    setPrevLoadedUrl(loadedUrl)
    setEnteredUrl(null)
  }

  useEffect(() => {
    if (!loadedUrl || enteredUrl === loadedUrl) return
    let raf2 = 0
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setEnteredUrl(loadedUrl))
    })
    return () => {
      cancelAnimationFrame(raf1)
      cancelAnimationFrame(raf2)
    }
  }, [loadedUrl, enteredUrl])

  if (isNone || !mediaUrl) return null

  const targetOpacity = isRunning ? 0.35 : 0.75

  const renderLayer = (url: string, opacity: number) => {
    if (isVideoUrl(url)) {
      return (
        <video
          key={url}
          autoPlay={!reduceMotion}
          muted
          loop
          playsInline
          className="absolute inset-0 w-full h-full object-cover transition-opacity duration-700"
          style={{ opacity }}
        >
          <source src={url} />
        </video>
      )
    }
    if (isGifUrl(url)) {
      return (
        <Image
          key={url}
          src={url}
          alt=""
          fill
          className="absolute inset-0 object-cover transition-opacity duration-700"
          style={{ opacity }}
          unoptimized
        />
      )
    }
    return (
      <div
        key={url}
        className="absolute inset-0 transition-opacity duration-700"
        style={{
          opacity,
          backgroundImage: `url(${url})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      />
    )
  }

  return (
    <div className={`absolute inset-0 ${className ?? ""}`}>
      {prevUrl && prevUrl !== loadedUrl && renderLayer(prevUrl, 0)}
      {loadedUrl && renderLayer(loadedUrl, enteredUrl === loadedUrl ? targetOpacity : 0)}
      <div className="absolute inset-0 bg-black/30" />
    </div>
  )
}
