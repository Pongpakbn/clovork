"use client"

import { useAuth } from "@/components/providers"
import { Sidebar } from "@/components/layout/sidebar"
import { usePathname, useRouter } from "next/navigation"
import { useEffect } from "react"

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  const pathname = usePathname()
  const router = useRouter()

  const isAuthPage = pathname === "/login" || pathname === "/register"

  useEffect(() => {
    if (loading) return

    if (!user && !isAuthPage) {
      router.push("/login")
    } else if (user && isAuthPage) {
      router.push("/board")
    }
  }, [user, loading, pathname, router, isAuthPage])

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Loading...</div>
      </div>
    )
  }

  if (!user && !isAuthPage) {
    return null // Will redirect
  }

  if (user && isAuthPage) {
    return null // Will redirect
  }

  return (
    <div className="flex h-full">
      <Sidebar />
      <main className="flex-1 overflow-auto">
        {children}
      </main>
    </div>
  )
}
