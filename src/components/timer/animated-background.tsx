"use client"

import { useState, useEffect, useRef } from "react"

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

function isVideoUrl(url: string): boolean {
  return /\.(mp4|webm)(\?|$)/i.test(url)
}

function isGifUrl(url: string): boolean {
  return /\.gif(\?|$)/i.test(url)
}

/** Convert share URLs into direct media URLs */
function resolveMediaUrl(raw: string): string {
  try {
    const url = new URL(raw)

    // Giphy: giphy.com/gifs/xxx or giphy.com/gifs/name-xxx
    if (url.hostname === "giphy.com" || url.hostname === "www.giphy.com") {
      const parts = url.pathname.split("/").filter(Boolean)
      // /gifs/OuQmhmAAdJFLi or /gifs/username-OuQmhmAAdJFLi
      if (parts[0] === "gifs" && parts[1]) {
        const id = parts[parts.length - 1]
        return `https://media.giphy.com/media/${id}/giphy.gif`
      }
    }

    // Tenor: tenor.com/view/xxx-xxx or tenor.com/xxx.gif
    if (url.hostname === "tenor.com" || url.hostname === "www.tenor.com") {
      if (url.pathname.endsWith(".gif")) {
        return raw
      }
      // Extract the GIF ID from view URL
      const match = url.pathname.match(/(\d+)$/)
      if (match) {
        return `https://media.tenor.com/${match[1]}/AC8KnkNjJYMAAAAd/test.gif`
      }
    }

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
  const mediaUrl = rawUrl ? resolveMediaUrl(rawUrl) : undefined

  const [loadedUrl, setLoadedUrl] = useState<string | null>(null)
  const [prevUrl, setPrevUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!mediaUrl) {
      setLoadedUrl(null)
      return
    }

    if (mediaUrl === loadedUrl) return

    setPrevUrl(loadedUrl)
    setLoadedUrl(mediaUrl)
  }, [mediaUrl])

  if (isNone || !mediaUrl) return null

  const targetOpacity = isRunning ? 0.35 : 0.75

  const renderLayer = (url: string, opacity: number) => {
    if (isVideoUrl(url)) {
      return (
        <video
          key={url}
          autoPlay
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
        <img
          key={url}
          src={url}
          alt=""
          className="absolute inset-0 w-full h-full object-cover transition-opacity duration-700"
          style={{ opacity }}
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
      {loadedUrl && renderLayer(loadedUrl, targetOpacity)}
      <div className="absolute inset-0 bg-black/30" />
    </div>
  )
}

export function getBackgroundUrl(backgroundId: string | null | undefined, customUrl?: string | null): string | null {
  if (!backgroundId || backgroundId === "none") return null
  if (backgroundId === "custom") return customUrl ?? null
  return BUILT_IN_BACKGROUNDS.find(b => b.id === backgroundId)?.url ?? null
}
