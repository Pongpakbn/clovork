// Bump this version with each deploy to invalidate cached assets
const CACHE_VERSION = "v7"
const CACHE_NAME = `clovork-${CACHE_VERSION}`

const STATIC_ASSETS = [
  "/timer",
  "/manifest.json",
  "/clovork.png",
]

// Install: cache static shell (tolerate individual failures)
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(
          STATIC_ASSETS.map((url) =>
            cache.add(url).catch(() => {})
          )
        )
      )
      // skipWaiting must settle inside waitUntil, or the worker can be
      // terminated before precaching finishes
      .then(() => self.skipWaiting())
  )
})

// Activate: clean old caches
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  )
})

// Fetch: network-first, fall back to cache
self.addEventListener("fetch", (event) => {
  const { request } = event

  // Skip non-GET and cross-origin requests
  if (request.method !== "GET") return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  // Skip API requests — always hit network
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/trpc")) return

  event.respondWith(
    fetch(request)
      .then((response) => {
        // Cache successful responses for static assets
        if (
          response.ok &&
          (url.pathname.startsWith("/_next/static/") ||
            url.pathname.startsWith("/clovork") ||
            url.pathname.startsWith("/manifest"))
        ) {
          // The write must be inside waitUntil — the response is returned
          // immediately and the worker can be killed before the put lands
          const clone = response.clone()
          event.waitUntil(
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone))
          )
        }
        return response
      })
      .catch(() => {
        // Offline: try cache
        return caches.match(request).then((cached) => {
          if (cached) return cached

          // For navigation requests, return the cached timer page — and a
          // 503 if it failed to precache, rather than an undefined response.
          if (request.mode === "navigate") {
            return caches.match("/timer").then((page) => page || new Response("Offline", { status: 503 }))
          }

          return new Response("Offline", { status: 503 })
        })
      })
  )
})

// Push notification support (for timer completion)
self.addEventListener("push", (event) => {
  // Tolerate missing or non-JSON payloads instead of throwing the
  // notification away.
  const data = { title: "Clovork", body: "Session complete!", url: "/timer" }
  if (event.data) {
    try {
      Object.assign(data, event.data.json())
    } catch {}
  }

  const options = {
    body: data.body,
    icon: "/clovork.png",
    badge: "/clovork.png",
    vibrate: [200, 100, 200],
    data: {
      url: data.url || "/timer",
    },
  }

  event.waitUntil(self.registration.showNotification(data.title || "Clovork", options))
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
