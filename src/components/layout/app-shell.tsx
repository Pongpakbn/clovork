"use client"

import { useAuth } from "@/components/providers"
import { QuickCaptureButton } from "@/components/kanban/quick-capture"
import { Onboarding, isOnboarded } from "@/components/onboarding"
import { AnimatedBackground } from "@/components/timer/animated-background"
import { TimerDashboard } from "@/components/timer/timer-dashboard"
import { SectionErrorBoundary } from "@/components/section-error-boundary"
import { TaskPanel } from "@/components/layout/task-panel"
import { PageSheet } from "@/components/layout/page-sheet"
import { LoadingScreen } from "@/components/layout/loading-screen"
import { usePathname, useRouter } from "next/navigation"
import { useEffect, useState, useCallback } from "react"
import { trpc } from "@/lib/trpc"
import { LayoutGrid, Settings } from "lucide-react"
import { Button } from "@/components/ui/button"
import { type DockPage } from "@/components/layout/dock"

const SHEET_TITLES: Record<string, string> = {
  board: "Board",
  calendar: "Calendar",
  stats: "Statistics",
  garden: "My Garden",
  settings: "Settings",
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  const pathname = usePathname()
  const router = useRouter()
  const [showOnboarding, setShowOnboarding] = useState(false)
  const utils = trpc.useUtils()
  const processRecurring = trpc.tasks.processRecurring.useMutation()
  const { data: settings } = trpc.settings.get.useQuery(undefined, {
    staleTime: 60_000,
  })

  const isAuthPage = pathname === "/login" || pathname === "/register"
  const isTimerPage = pathname === "/timer"

  const routeToPage: Record<string, DockPage> = {
    "/board": "board",
    "/calendar": "calendar",
    "/stats": "stats",
    "/garden": "garden",
    "/settings": "settings",
  }
  const activeSheet = isTimerPage ? null : (routeToPage[pathname] ?? null)

  useEffect(() => {
    if (loading) return
    if (!user && !isAuthPage) {
      router.push("/login")
    } else if (user && isAuthPage) {
      router.push("/timer")
    }
  }, [user, loading, isAuthPage, router])

  useEffect(() => {
    if (user && !isAuthPage && !isOnboarded()) {
      setShowOnboarding(true)
    }
  }, [user, isAuthPage])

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
  }, [user])

  const handlePageChange = useCallback(
    (page: DockPage) => {
      if (page === null) {
        router.push("/timer")
      } else {
        const routeMap: Record<string, string> = {
          board: "/board",
          calendar: "/calendar",
          stats: "/stats",
          garden: "/garden",
          settings: "/settings",
        }
        router.push(routeMap[page] ?? "/timer")
      }
    },
    [router]
  )

  const handleCloseSheet = useCallback(() => {
    router.push("/timer")
  }, [router])

  if (loading) {
    return <LoadingScreen />
  }

  if (!user && !isAuthPage) return null
  if (user && isAuthPage) return null

  const isBottomSheet = activeSheet !== null && activeSheet !== "settings"
  const isRightDrawer = activeSheet === "settings"

  return (
    <>
      {showOnboarding && (
        <Onboarding onComplete={() => setShowOnboarding(false)} />
      )}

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



      {/* Bottom sheet for Board, Calendar, Stats, Garden */}
      <PageSheet
        open={isBottomSheet}
        onClose={handleCloseSheet}
        title={activeSheet ? SHEET_TITLES[activeSheet] ?? "" : ""}
        side="bottom"
      >
        <div className="p-6">
          <SectionErrorBoundary name={activeSheet ?? "Page"}>
            {!isTimerPage && children}
          </SectionErrorBoundary>
        </div>
      </PageSheet>

      {/* Right drawer for Settings */}
      <PageSheet
        open={isRightDrawer}
        onClose={handleCloseSheet}
        title="Settings"
        side="right"
      >
        <div className="p-6">
          <SectionErrorBoundary name="Settings">
            {children}
          </SectionErrorBoundary>
        </div>
      </PageSheet>
    </>
  )
}
