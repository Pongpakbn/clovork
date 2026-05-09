"use client"

import { useAuth } from "@/components/providers"
import { Sidebar } from "@/components/layout/sidebar"
import { QuickCaptureButton } from "@/components/kanban/quick-capture"
import { usePathname, useRouter } from "next/navigation"
import { useEffect } from "react"

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  const pathname = usePathname()
  const router = useRouter()

  const isAuthPage = pathname === "/login" || pathname === "/register"

  // Wait for auth to resolve before rendering protected pages
  // This prevents race condition where user is null briefly during query pending
  useEffect(() => {
    if (loading) return

    if (!user && !isAuthPage) {
      router.push("/login")
    } else if (user && isAuthPage) {
      router.push("/board")
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, loading, isAuthPage])

  // Keep showing loading while auth is being determined
  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Loading...</div>
      </div>
    )
  }

  // Don't render children until auth state is resolved
  if (!user && !isAuthPage) {
    return null
  }

  if (user && isAuthPage) {
    return null
  }

  return (
    <div className="flex flex-col h-full">
      <Sidebar />
      <main className="flex-1 overflow-auto">
        {children}
      </main>
      <QuickCaptureButton />
    </div>
  )
}
