"use client"

import { useEffect, useState } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { MotionConfig } from "framer-motion"
import { toast } from "sonner"
import { runBootMigrations } from "@/lib/migrate-storage"
import { KEY_PREFIX } from "@/lib/store/storage"
import { qk } from "@/lib/store"

// One-time migrations MUST run before the first storage read of the session.
// Module scope (not an effect): child components mount — and their useQuery /
// useState initializers read localStorage — before any parent effect fires,
// and the settings query pins its first read with staleTime: Infinity, so an
// effect-time migration would leave migrated users on defaults all session.
// Guarded for SSR; a throwing migration is caught inside (never crashes boot).
if (typeof window !== "undefined") {
  runBootMigrations()
}

/**
 * Root client providers. Now that the app is browser-only (no server backend),
 * this sets up the React Query client that backs the localStorage data layer in
 * `@/lib/store`, plus service-worker registration and OS dark-mode syncing.
 */
export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 5 * 1000,
            // queryFns here read localStorage synchronously — they can't fail
            // transiently, so retrying and refetching on reconnect only adds
            // noise (per-query config in @/lib/store/hooks.ts is stricter).
            retry: false,
            refetchOnReconnect: false,
            refetchOnWindowFocus: false,
          },
        },
      })
  )

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      // Only a page that was ALREADY controlled can be running an old build.
      // Checked before registering: sw.js claims clients on activate, so on a
      // first-ever install the page has a controller by the time "activated"
      // fires — and every new visitor was told a new version was available.
      const wasControlled = !!navigator.serviceWorker.controller
      // updateViaCache: 'none' — the HTTP cache must never serve a stale
      // sw.js, or a deploy with a new build stamp reaches users late
      // (the browser may keep the old worker for up to 24h otherwise).
      navigator.serviceWorker
        .register(`/sw.js?v=${encodeURIComponent(process.env.CLOVORK_BUILD ?? "dev")}`, { scope: "/", updateViaCache: "none" })
        .then((registration) => {
          // Surface a new deploy instead of silently swapping the worker
          // under a live page (sw.js calls skipWaiting immediately).
          registration.addEventListener("updatefound", () => {
            const worker = registration.installing
            worker?.addEventListener("statechange", () => {
              if (worker.state === "activated" && wasControlled) {
                toast("A new version is available", {
                  description: "Reload to pick up the latest changes.",
                  action: { label: "Reload", onClick: () => window.location.reload() },
                  duration: Infinity,
                })
              }
            })
          })
        })
        .catch((err) => {
          console.warn("[SW] Registration failed:", err)
        })
    }
  }, [])

  // Cross-tab sync: a `storage` event fires only in tabs OTHER than the
  // writer, so this can't loop. The settings query pins its first read
  // (staleTime: Infinity) and writes invalidate only the writing tab — without
  // this, tab B never sees tab A's changes.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key?.startsWith(KEY_PREFIX)) {
        queryClient.invalidateQueries({ queryKey: qk.settings })
      }
    }
    window.addEventListener("storage", onStorage)
    return () => window.removeEventListener("storage", onStorage)
  }, [queryClient])

  // The app is a tool, not a document: nothing on it can be picked up and dragged out (text,
  // numbers, images, links into another tab). Text fields still work as normal. Selection itself
  // is switched off in globals.css; this covers dragging, including in browsers that ignore the
  // CSS for images and links.
  useEffect(() => {
    const onDragStart = (e: DragEvent) => {
      const el = e.target instanceof Element ? e.target : null
      if (el?.closest("input, textarea, [contenteditable='true']")) return
      e.preventDefault()
    }
    document.addEventListener("dragstart", onDragStart)
    return () => document.removeEventListener("dragstart", onDragStart)
  }, [])

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)")
    const apply = (dark: boolean) => {
      // Toggle classes rather than overwriting className, so any other class
      // ever set on <html> survives a theme change.
      document.documentElement.classList.toggle("dark", dark)
      document.documentElement.classList.toggle("light", !dark)
    }
    apply(mq.matches)
    const handler = (e: MediaQueryListEvent) => apply(e.matches)
    mq.addEventListener("change", handler)
    return () => mq.removeEventListener("change", handler)
  }, [])

  return (
    <QueryClientProvider client={queryClient}>
      {/* Every framer-motion animation in the app respects the OS
          reduced-motion setting (the CSS side lives in globals.css). */}
      <MotionConfig reducedMotion="user">
        {children}
      </MotionConfig>
    </QueryClientProvider>
  )
}
