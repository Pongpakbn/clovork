import path from "path"
import type { NextConfig } from "next"

const isDev = process.env.NODE_ENV !== "production"

// Content-Security-Policy. The app loads only first-party code but external
// media (Unsplash/Unsplash-style backgrounds, Tenor/Giphy GIFs, the lofi
// stream), hence the https: media/img sources. 'unsafe-inline' for scripts is
// required by Next's inline bootstrap; nonce-based script CSP needs
// middleware to stamp nonces — revisit if that ever lands. The YouTube sound
// plays through the official IFrame player, so its script host and the
// nocookie embed frame are allowlisted explicitly.
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://www.youtube.com${isDev ? " 'unsafe-eval'" : ""}`, // 'unsafe-eval': HMR in dev only
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' https: data: blob:",
  "media-src 'self' https: blob: data:",
  "connect-src 'self'",
  "font-src 'self'",
  `frame-src 'self' https://www.youtube-nocookie.com`,
  "worker-src 'self'",
  "manifest-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ")

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-DNS-Prefetch-Control", value: "on" },
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
]

// The service worker must never come from the HTTP cache, or a deploy with a
// bumped CACHE_VERSION reaches users up to 24h late (PWA guide §8).
const swHeaders = [
  { key: "Content-Type", value: "application/javascript; charset=utf-8" },
  { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
  { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
]

const nextConfig: NextConfig = {
  turbopack: {
    root: path.resolve(__dirname),
  },
  // Don't leak framework/version via X-Powered-By
  poweredByHeader: false,
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "*.tenor.com" },
      // Now-playing card thumbnails
      { protocol: "https", hostname: "i.ytimg.com" },
    ],
  },
  async redirects() {
    return [
      // Prerendered, cacheable 301 instead of a request-time redirect() render
      { source: "/", destination: "/timer", permanent: true },
    ]
  },
  async headers() {
    return [
      // The specific block must come AFTER the catch-all: for duplicate keys
      // the later match wins, so /sw.js's stricter CSP overrides the global.
      { source: "/(.*)", headers: securityHeaders },
      { source: "/sw.js", headers: swHeaders },
    ]
  },
}

export default nextConfig
