"use client"

import { useEffect, useState } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { migratePoromodoKeys, extractEmbeddedCustomBackground } from "@/lib/migrate-storage"

/**
 * Root client providers. Now that the app is browser-only (no server backend),
 * this sets up the React Query client that backs the localStorage data layer in
 * `@/lib/store`, plus one-time migration + service-worker registration and OS
 * dark-mode syncing.
 */
export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 5 * 1000,
            refetchOnWindowFocus: false,
          },
        },
      })
  )

  useEffect(() => {
    // One-time migrations: rename old poromodo_* keys, and move an embedded
    // data-URL background out of the settings blob into its own key.
    migratePoromodoKeys()
    extractEmbeddedCustomBackground()

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch((err) => {
        console.warn("[SW] Registration failed:", err)
      })
    }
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

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}
