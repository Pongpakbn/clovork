"use client"

import dynamic from "next/dynamic"
import type { ReactNode } from "react"
import { Onboarding, isOnboarded } from "@/components/onboarding"
import { SectionErrorBoundary } from "@/components/section-error-boundary"

// The background derives its output from `settings`, which is read from
// localStorage (undefined on the server, populated on the client). Loading it
// client-only avoids hydration mismatches — e.g. a background image layer
// that's `null` on the server but present on the client.
const AnimatedBackground = dynamic(
  () => import("@/components/timer/animated-background").then(m => ({ default: m.AnimatedBackground })),
  { ssr: false }
)
import { SessionStateProvider } from "@/hooks/use-session-state"
import { useEffect, useState } from "react"
import { useSettingsQuery } from "@/lib/store"

export function AppShell({ children }: { children: ReactNode }) {
  const [showOnboarding, setShowOnboarding] = useState(false)
  const { data: settings } = useSettingsQuery()

  // Which build is this? Inlined at build time by next.config env — check
  // the console (or document.documentElement.dataset.build) to rule a stale
  // deploy in or out before debugging anything else.
  useEffect(() => {
    const stamp = process.env.CLOVORK_BUILD ?? "unknown"
    console.info(`[clovork] build ${stamp}`)
    document.documentElement.dataset.build = stamp
  }, [])

  useEffect(() => {
    // isOnboarded() reads localStorage (client-only); we must read it after
    // mount and update state to avoid an SSR/client hydration mismatch.
    if (!isOnboarded()) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setShowOnboarding(true)
    }
  }, [])

  return (
    <>
      <a
        href="#timer-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-100 focus:rounded-lg focus:bg-background focus:px-4 focus:py-2 focus:text-foreground focus:border focus:border-border focus:shadow-lg"
      >
        Skip to timer
      </a>

      {showOnboarding && (
        <Onboarding onComplete={() => setShowOnboarding(false)} />
      )}

      <SessionStateProvider>
        {/* Full-screen immersive background */}
        <div className="fixed inset-0 z-0">
          <AnimatedBackground
            backgroundId={settings?.backgroundId}
            customUrl={settings?.customBackgroundUrl}
          />
        </div>

        {/* Page content over the background */}
        <div className="relative z-10 min-h-screen overflow-y-auto">
          <SectionErrorBoundary name="Timer" resetKeys={[settings]}>
            {children}
          </SectionErrorBoundary>
        </div>
      </SessionStateProvider>
    </>
  )
}
