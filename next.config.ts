import path from "path"
import { execSync } from "child_process"
import type { NextConfig } from "next"

const isDev = process.env.NODE_ENV !== "production"

// Build stamp inlined into the bundle (env is build-time via DefinePlugin —
// see node_modules/next/dist/docs env.md). The app logs it on load so "is
// production actually running this build?" is answerable from the console —
// deploys are manual on a server, and a stale process has already fooled us
// once. Git-less builds (e.g. from a tarball) fall back to a timestamp.
//
// The stamp also versions the service-worker cache (/sw.js?v=<stamp>), so it
// must change whenever the built code does: a build from a working tree with
// uncommitted changes gets a "-dirty-<timestamp>" suffix — the bare commit
// hash would repeat the previous build's stamp and leave users on a stale
// cache.
function buildStamp(): string {
  const git = (cmd: string) =>
    execSync(cmd, { stdio: ["ignore", "pipe", "ignore"] }).toString().trim()
  const timestamp = () => new Date().toISOString().replace(/[:T]/g, "-").slice(0, 19)
  try {
    const hash = git("git rev-parse --short HEAD")
    const dirty = git("git status --porcelain") !== ""
    return dirty ? `${hash}-dirty-${timestamp()}` : hash
  } catch {
    return `nogit-${timestamp()}`
  }
}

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
  env: {
    // Note: keys starting with "__" are rejected by Next's env validation
    CLOVORK_BUILD: buildStamp(),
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
      // The Workspace registry manifest (scripts/wds-manifest.mjs): public names and prose only, readable from any origin.
      { source: "/wds-workspace.json", headers: [{ key: "Access-Control-Allow-Origin", value: "*" }] },
    ]
  },
}

export default nextConfig
