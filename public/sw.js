// Bump this version with each deploy to invalidate cached assets
const CACHE_VERSION = "v3"
const CACHE_NAME = `poromodo-${CACHE_VERSION}`

const STATIC_ASSETS = [
  "/timer",
  "/manifest.json",
  "/clovork.png",
]

// Install: cache static shell (tolerate individual failures)
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        STATIC_ASSETS.map((url) =>
          cache.add(url).catch(() => {})
        )
      )
    )
  )
  self.skipWaiting()
})

// Activate: clean old caches
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  )
  self.clients.claim()
})

// Fetch: network-first, fall back to cache
self.addEventListener("fetch", (event) => {
  const { request } = event

  // Skip non-GET and cross-origin requests
  if (request.method !== "GET") return

  // Skip API and auth requests — always hit network
  if (request.url.includes("/api/") || request.url.includes("/trpc")) return

  event.respondWith(
    fetch(request)
      .then((response) => {
        // Cache successful responses for static assets
        if (response.ok && (
          request.url.includes("/_next/static/") ||
          request.url.includes("/clovork") ||
          request.url.includes("/manifest")
        )) {
          const clone = response.clone()
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone))
        }
        return response
      })
      .catch(() => {
        // Offline: try cache
        return caches.match(request).then((cached) => {
          if (cached) return cached

          // For navigation requests, return the cached timer page
          if (request.mode === "navigate") {
            return caches.match("/timer")
          }

          return new Response("Offline", { status: 503 })
        })
      })
  )
})

// Push notification support (for timer completion)
self.addEventListener("push", (event) => {
  if (!event.data) return

  const data = event.data.json()
  const options = {
    body: data.body || "Session complete!",
    icon: "/clovork.png",
    badge: "/clovork.png",
    vibrate: [200, 100, 200],
    data: {
      url: data.url || "/timer",
    },
  }

  event.waitUntil(self.registration.showNotification(data.title || "Poromodo", options))
})

self.addEventListener("notificationclick", (event) => {
  event.notification.close()
  const rawUrl = event.notification.data?.url
  if (!rawUrl) return
  // Validate origin to prevent open redirect attacks
  try {
    const url = new URL(rawUrl, self.location.origin)
    if (url.origin !== self.location.origin) return
    event.waitUntil(clients.openWindow(url))
  } catch {}
})
