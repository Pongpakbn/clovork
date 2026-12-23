"use client"

import { useEffect, useState } from "react"
import Image from "next/image"
import { useReducedMotion } from "framer-motion"
import { isVideoUrl, isGifUrl, resolveMediaUrl } from "@/lib/media-url"
import { BUILT_IN_BACKGROUNDS, SHUFFLE_ID } from "@/lib/backgrounds"
import { useShuffledBackground } from "@/lib/background-shuffle"
import { getUploadUrl, isUploadRef, subscribeUploads } from "@/lib/media-blob-store"

// Matches the layers' duration-700, plus a little slack.
const FADE_OUT_MS = 1000

// The object URL behind an upload ref (null once the file is gone). `loading` while a newly chosen
// ref is being looked up. Any other id passes straight through as not loading.
function useUploadUrl(id: string | null | undefined): { url: string | null; loading: boolean } {
  const ref = id && isUploadRef(id) ? id : null
  const [found, setFound] = useState<{ ref: string; url: string | null } | null>(null)
  useEffect(() => {
    if (!ref) return
    let alive = true
    const load = () => { getUploadUrl(ref).then((url) => { if (alive) setFound({ ref, url }) }) }
    load()
    const unsubscribe = subscribeUploads(load)
    return () => { alive = false; unsubscribe() }
  }, [ref])
  if (!ref) return { url: null, loading: false }
  return found?.ref === ref ? { url: found.url, loading: false } : { url: null, loading: true }
}

interface AnimatedBackgroundProps {
  backgroundId: string | null | undefined
  customUrl?: string | null
  isRunning?: boolean
  className?: string
}

export function AnimatedBackground({ backgroundId, customUrl, isRunning, className }: AnimatedBackgroundProps) {
  const shuffled = useShuffledBackground()
  const id = backgroundId === SHUFFLE_ID ? shuffled : backgroundId
  const upload = useUploadUrl(id)
  const linkUrl = id === "custom" ? customUrl : BUILT_IN_BACKGROUNDS.find(b => b.id === id)?.url

  const [prevLoadedUrl, setPrevLoadedUrl] = useState<string | null>(null)
  const [prevUrl, setPrevUrl] = useState<string | null>(null)
  // Crossfade: CSS transitions don't run on mount, so a layer rendered
  // directly at its target opacity pops in. Mount at 0 instead, then bump to
  // the target after a double requestAnimationFrame (one frame past paint) —
  // the old layer fades out while the new one fades in.
  const [enteredUrl, setEnteredUrl] = useState<string | null>(null)
  const reduceMotion = useReducedMotion() ?? false

  const mediaUrl = upload.url ?? (linkUrl ? resolveMediaUrl(linkUrl) : null)
  // Keep the current background up while the next one is on its way: an upload being looked up, or
  // a shuffle still loading its pick (the one on screen may have just been deleted).
  const waiting = upload.loading || (backgroundId === SHUFFLE_ID && !mediaUrl)
  const loadedUrl = waiting ? prevLoadedUrl : mediaUrl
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

  // A faded-out video would otherwise keep decoding behind the new background.
  useEffect(() => {
    if (!prevUrl) return
    const timer = setTimeout(() => setPrevUrl(null), FADE_OUT_MS)
    return () => clearTimeout(timer)
  }, [prevUrl])

  if (!loadedUrl) return null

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
      {renderLayer(loadedUrl, enteredUrl === loadedUrl ? targetOpacity : 0)}
      <div className="absolute inset-0 bg-black/30" />
    </div>
  )
}
