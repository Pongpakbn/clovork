// The cache version comes from the registration URL (/sw.js?v=<build stamp>,
// see providers.tsx), so every new build gets a fresh cache and a new worker
// without anyone editing this file by hand.
const CACHE_VERSION = new URL(self.location.href).searchParams.get("v") || "dev"
const CACHE_NAME = `clovork-${CACHE_VERSION}`

const STATIC_ASSETS = [
  "/timer",
  "/manifest.json",
  "/clovork.png",
  "/clovork-f.webp",
  "/favicon.ico",
  "/icon.png",
  "/apple-icon.png",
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
  if (url.pathname.startsWith("/api/")) return

  event.respondWith(
    fetch(request)
      .then((response) => {
        // Cache successful responses for static assets
        if (
          response.ok &&
          (url.pathname.startsWith("/_next/static/") ||
            url.pathname.startsWith("/img/") ||
            url.pathname.startsWith("/breathing/") ||
            // Ambience loops: cached on first play so they work offline
            url.pathname.startsWith("/sounds/") ||
            url.pathname.startsWith("/icons/") ||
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
        // Keep the offline shell fresh: refresh the cached /timer page on
        // every successful navigation to it, not just at install time.
        if (response.ok && request.mode === "navigate" && url.pathname === "/timer") {
          const clone = response.clone()
          event.waitUntil(
            caches.open(CACHE_NAME).then((cache) => cache.put("/timer", clone))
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

// Notifications are shown via registration.showNotification() from the page
// (see timer-notifications.ts); there is no push subscription, so no "push"
// handler. notificationclick still applies to those notifications.
self.addEventListener("notificationclick", (event) => {
  event.notification.close()
  const rawUrl = event.notification.data?.url
  if (!rawUrl) return
  // Validate origin to prevent open redirect attacks
  try {
    const url = new URL(rawUrl, self.location.origin)
    if (url.origin !== self.location.origin) return
    // Go back to the open app — a second tab would run its own copy of the timer
    event.waitUntil(
      clients
        .matchAll({ type: "window", includeUncontrolled: true })
        .then((windows) => (windows.length > 0 ? windows[0].focus() : clients.openWindow(url)))
    )
  } catch {}
})
