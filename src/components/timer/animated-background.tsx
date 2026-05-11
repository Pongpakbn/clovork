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
    id: "night-city",
    name: "Night City",
    thumbnail: "https://images.unsplash.com/photo-1514565131-fce0801e5785?w=400&q=60",
    url: "https://images.unsplash.com/photo-1514565131-fce0801e5785?w=1920&q=80",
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
    thumbnail: "https://images.unsplash.com/photo-1475274047050-1d0c55b7b10c?w=400&q=60",
    url: "https://images.unsplash.com/photo-1475274047050-1d0c55b7b10c?w=1920&q=80",
  },
  {
    id: "snowy-cabin",
    name: "Snowy Cabin",
    thumbnail: "https://images.unsplash.com/photo-1540541338287-41700207dee6?w=400&q=60",
    url: "https://images.unsplash.com/photo-1540541338287-41700207dee6?w=1920&q=80",
  },
  {
    id: "autumn-leaves",
    name: "Autumn Leaves",
    thumbnail: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&q=60",
    url: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=1920&q=80",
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
  const imageUrl = isCustom ? customUrl : BUILT_IN_BACKGROUNDS.find(b => b.id === backgroundId)?.url

  const [loadedUrl, setLoadedUrl] = useState<string | null>(null)
  const [prevUrl, setPrevUrl] = useState<string | null>(null)
  const imgRef = useRef<HTMLImageElement | null>(null)

  useEffect(() => {
    if (!imageUrl) {
      setLoadedUrl(null)
      return
    }

    // Same URL — already loaded, skip preloading
    if (imageUrl === loadedUrl) return

    const img = new Image()
    imgRef.current = img
    img.onload = () => {
      setPrevUrl(loadedUrl)
      setLoadedUrl(imageUrl)
    }
    img.onerror = () => {
      setLoadedUrl(null)
    }
    img.src = imageUrl

    return () => {
      imgRef.current = null
    }
  }, [imageUrl])

  if (isNone || !imageUrl) return null

  const targetOpacity = isRunning ? 0.35 : 0.75

  return (
    <div className={`absolute inset-0 ${className ?? ""}`}>
      {/* Previous background (crossfade out) */}
      {prevUrl && prevUrl !== loadedUrl && (
        <div
          className="absolute inset-0 transition-opacity duration-700"
          style={{
            opacity: 0,
            backgroundImage: `url(${prevUrl})`,
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        />
      )}
      {/* Current background (crossfade in) */}
      {loadedUrl && (
        <div
          className="absolute inset-0 transition-opacity duration-700"
          style={{
            opacity: targetOpacity,
            backgroundImage: `url(${loadedUrl})`,
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        />
      )}
      <div className="absolute inset-0 bg-black/30" />
    </div>
  )
}

export function getBackgroundUrl(backgroundId: string | null | undefined, customUrl?: string | null): string | null {
  if (!backgroundId || backgroundId === "none") return null
  if (backgroundId === "custom") return customUrl ?? null
  return BUILT_IN_BACKGROUNDS.find(b => b.id === backgroundId)?.url ?? null
}
