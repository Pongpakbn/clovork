"use client"

import { useAuth } from "@/components/providers"

import { Onboarding, isOnboarded } from "@/components/onboarding"
import { AnimatedBackground } from "@/components/timer/animated-background"
import { TimerDashboard } from "@/components/timer/timer-dashboard"
import { SectionErrorBoundary } from "@/components/section-error-boundary"
import { PageSheet } from "@/components/layout/page-sheet"
import { LoadingScreen } from "@/components/layout/loading-screen"
import { GuestCtaBanner } from "@/components/guest-cta-banner"
import { GuestHint } from "@/components/guest-hint"
import { LoginDialogProvider } from "@/components/login-dialog-provider"
import { SessionStateProvider } from "@/hooks/use-session-state"
import { usePathname, useRouter } from "next/navigation"
import { useEffect, useState, useCallback } from "react"
import { trpc } from "@/lib/trpc"

type DockPage = "timer" | "calendar" | "stats" | "settings" | null

const SHEET_TITLES: Record<string, string> = {
  calendar: "Calendar",
  stats: "Statistics",
  settings: "Settings",
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading, isGuest } = useAuth()
  const pathname = usePathname()
  const router = useRouter()
  const [showOnboarding, setShowOnboarding] = useState(false)
  const utils = trpc.useUtils()
  const processRecurring = trpc.tasks.processRecurring.useMutation()
  const { data: settings } = trpc.settings.get.useQuery(undefined, {
    staleTime: 60_000,
    enabled: !!user,
  })

  const isAuthPage = pathname === "/login" || pathname === "/register"
  const isTimerPage = pathname === "/timer"

  const routeToPage: Record<string, DockPage> = {
    "/calendar": "calendar",
    "/stats": "stats",
    "/settings": "settings",
  }
  const activeSheet = isTimerPage ? null : (routeToPage[pathname] ?? null)

  useEffect(() => {
    if (loading) return
    if (!user && !isAuthPage && !isGuest) {
      router.push("/login")
    } else if (user && isAuthPage) {
      router.push("/timer")
    }
  }, [user, loading, isAuthPage, isGuest, router])

  useEffect(() => {
    if (user && !isGuest && !isAuthPage && !isOnboarded()) {
      setShowOnboarding(true)
    }
  }, [user, isAuthPage, isGuest])

  useEffect(() => {
    if (user && !isAuthPage) {
      processRecurring.mutate(undefined, {
        onSuccess: (res) => {
          if (res?.processed > 0) {
            utils.tasks.list.invalidate()
          }
        },
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on auth change, not on mutation reference
  }, [user, isAuthPage])

  const handleCloseSheet = useCallback(() => {
    router.push("/timer")
  }, [router])

  if (loading) {
    return <LoadingScreen />
  }

  if (!user && !isGuest && !isAuthPage) return null
  if (user && isAuthPage) return null

  const isRightDrawer = activeSheet !== null

  return (
    <>
      <a
        href="#timer-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-100 focus:rounded-lg focus:bg-background focus:px-4 focus:py-2 focus:text-foreground focus:border focus:border-border focus:shadow-lg"
      >
        Skip to timer
      </a>
      {isGuest && <GuestCtaBanner />}
      {isGuest && <GuestHint />}

      {showOnboarding && (
        <Onboarding onComplete={() => setShowOnboarding(false)} />
      )}

      <SessionStateProvider>
      <LoginDialogProvider>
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

        {/* Right drawer for all pages */}
        <PageSheet
          open={isRightDrawer}
          onClose={handleCloseSheet}
          title={activeSheet ? SHEET_TITLES[activeSheet] ?? "" : ""}
          side="right"
        >
          <div className={activeSheet === "settings" ? "h-full overflow-hidden flex flex-col p-6" : "p-6"}>
            <SectionErrorBoundary name={activeSheet ?? "Page"}>
              {!isTimerPage && children}
            </SectionErrorBoundary>
          </div>
        </PageSheet>
      </LoginDialogProvider>
      </SessionStateProvider>
    </>
  )
}
