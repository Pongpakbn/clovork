"use client"

import { useAuth } from "@/components/providers"
import { Sidebar } from "@/components/layout/sidebar"
import { QuickCaptureButton } from "@/components/kanban/quick-capture"
import { Onboarding, isOnboarded } from "@/components/onboarding"
import { usePathname, useRouter } from "next/navigation"
import { useEffect, useState } from "react"

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  const pathname = usePathname()
  const router = useRouter()
  const [showOnboarding, setShowOnboarding] = useState(false)

  const isAuthPage = pathname === "/login" || pathname === "/register"

  useEffect(() => {
    if (loading) return

    if (!user && !isAuthPage) {
      router.push("/login")
    } else if (user && isAuthPage) {
      router.push("/board")
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, loading, isAuthPage])

  useEffect(() => {
    if (user && !isAuthPage && !isOnboarded()) {
      setShowOnboarding(true)
    }
  }, [user, isAuthPage])

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Loading...</div>
      </div>
    )
  }

  if (!user && !isAuthPage) {
    return null
  }

  if (user && isAuthPage) {
    return null
  }

  return (
    <>
      {showOnboarding && (
        <Onboarding onComplete={() => setShowOnboarding(false)} />
      )}
      <div className="flex flex-col h-full">
        <Sidebar />
        <main className="flex-1 overflow-auto">
          {children}
        </main>
        <QuickCaptureButton />
      </div>
    </>
  )
}
