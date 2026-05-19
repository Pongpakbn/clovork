"use client"
// NOTE: Token is stored in localStorage (not HttpOnly cookie).
// Acceptable risk for a personal app with no XSS surface.
// Not suitable for apps where XSS is a realistic threat vector.

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { trpc } from "@/lib/trpc"
import { createContext, useContext } from "react"

const TOKEN_KEY = "auth_token"

interface User {
  id: string
  email: string
  name: string | null
}

interface AuthContextValue {
  user: User | null
  loading: boolean
  logout: () => void
}

export const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  logout: () => {},
})

export const useAuth = () => useContext(AuthContext)

export function Providers({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true)

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch((err) => {
        console.warn("[SW] Registration failed:", err)
      })
    }
  }, [])

  const { data, isPending, isError } = trpc.auth.me.useQuery(undefined, {
    retry: false,
    enabled: mounted,
  })

  const { data: settings } = trpc.settings.get.useQuery(undefined, {
    staleTime: 60_000,
    enabled: mounted,
  })

  useEffect(() => {
    if (!settings) return
    const theme = settings.theme ?? "dark"
    localStorage.setItem("poromodo_theme", theme)
    if (theme === "system") {
      const isDark = window.matchMedia("(prefers-color-scheme: dark)").matches
      document.documentElement.className = isDark ? "dark" : "light"
    } else {
      document.documentElement.className = theme
    }
  }, [settings])

  useEffect(() => {
    if (isError) {
      console.error("[auth] Failed to fetch user session")
    }
  }, [isError])

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY)
    router.push("/login")
    router.refresh()
  }

  return (
    <AuthContext.Provider value={{ user: data ?? null, loading: isPending || !mounted, logout }}>
      {children}
    </AuthContext.Provider>
  )
}
