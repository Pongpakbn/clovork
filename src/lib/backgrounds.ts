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

/** settings.backgroundId when the background changes by itself (see background-shuffle.ts). */
export const SHUFFLE_ID = "shuffle"

/** What the shuffle draws from. */
export const SHUFFLE_SOURCES = ["all", "builtin", "uploads"] as const
export type ShuffleSource = (typeof SHUFFLE_SOURCES)[number]
