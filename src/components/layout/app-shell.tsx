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
import { PageSheet } from "@/components/layout/page-sheet"
import { SessionStateProvider } from "@/hooks/use-session-state"
import { usePathname, useRouter } from "next/navigation"
import { useEffect, useState, useCallback } from "react"
import { useSettingsQuery } from "@/lib/store"

type DockPage = "timer" | "settings" | null

const SHEET_TITLES: Record<string, string> = {
  settings: "Settings",
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const [showOnboarding, setShowOnboarding] = useState(false)
  const { data: settings } = useSettingsQuery()

  const isTimerPage = pathname === "/timer"

  const routeToPage: Record<string, DockPage> = {
    "/settings": "settings",
  }
  const activeSheet = isTimerPage ? null : (routeToPage[pathname] ?? null)

  useEffect(() => {
    // isOnboarded() reads localStorage (client-only); we must read it after
    // mount and update state to avoid an SSR/client hydration mismatch.
    if (!isOnboarded()) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setShowOnboarding(true)
    }
  }, [])

  const handleCloseSheet = useCallback(() => {
    router.push("/timer")
  }, [router])

  const isRightDrawer = activeSheet !== null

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

        {/* Right drawer for settings */}
        <PageSheet
          open={isRightDrawer}
          onClose={handleCloseSheet}
          title={activeSheet ? SHEET_TITLES[activeSheet] ?? "" : ""}
          side="right"
        >
          <div className="h-full overflow-hidden flex flex-col p-6">
            <SectionErrorBoundary name={activeSheet ?? "Page"}>
              {!isTimerPage && children}
            </SectionErrorBoundary>
          </div>
        </PageSheet>
      </SessionStateProvider>
    </>
  )
}
