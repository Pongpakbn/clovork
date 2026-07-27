"use client"

import dynamic from "next/dynamic"
import { Onboarding, isOnboarded } from "@/components/onboarding"
import { SectionErrorBoundary } from "@/components/section-error-boundary"

// These components derive their output from `settings`, which is read from
// localStorage (undefined on the server, populated on the client). Loading them
// client-only avoids hydration mismatches — e.g. FlipTimer vs TimerDisplay, or
// a background image layer that's `null` on the server but present on the client.
const AnimatedBackground = dynamic(
  () => import("@/components/timer/animated-background").then(m => ({ default: m.AnimatedBackground })),
  { ssr: false }
)
const TimerDashboard = dynamic(
  () => import("@/components/timer/timer-dashboard").then(m => ({ default: m.TimerDashboard })),
  { ssr: false, loading: () => <div className="relative min-h-screen" aria-hidden /> }
)
import { SessionStateProvider } from "@/hooks/use-session-state"
import { useEffect, useState } from "react"
import { useSettingsQuery } from "@/lib/store"

export function AppShell() {
  const [showOnboarding, setShowOnboarding] = useState(false)
  const { data: settings } = useSettingsQuery()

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

        {/* Timer as the always-visible background */}
        <div className="relative z-10 min-h-screen overflow-y-auto">
          <SectionErrorBoundary name="Timer">
            <TimerDashboard />
          </SectionErrorBoundary>
        </div>
      </SessionStateProvider>
    </>
  )
}
