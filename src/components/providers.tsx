"use client"
// NOTE: Token is stored in localStorage (not HttpOnly cookie).
// Acceptable risk for a personal app with no XSS surface.
// Not suitable for apps where XSS is a realistic threat vector.

import { useState, useEffect, Component } from "react"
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
  isGuest: boolean
  logout: () => void
}

export const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  isGuest: false,
  logout: () => {},
})

export const useAuth = () => useContext(AuthContext)

interface ErrorBoundaryState {
  hasError: boolean
  error: Error | null
}

class ErrorBoundary extends Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, error: null }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-background p-8">
          <div className="max-w-md space-y-4 text-center">
            <h1 className="text-2xl font-bold text-foreground">Something went wrong</h1>
            <p className="text-muted-foreground">{this.state.error?.message ?? "An unexpected error occurred."}</p>
            <button
              className="rounded-lg bg-primary px-6 py-2 text-primary-foreground hover:bg-primary/90 transition"
              onClick={() => this.setState({ hasError: false, error: null })}
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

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
    enabled: mounted && !!data,
  })

  useEffect(() => {
    if (!settings) return
    const theme = settings.theme ?? "system"
    const apply = (dark: boolean) => {
      document.documentElement.className = dark ? "dark" : "light"
    }

    if (theme === "system") {
      const mq = window.matchMedia("(prefers-color-scheme: dark)")
      apply(mq.matches)
      const handler = (e: MediaQueryListEvent) => apply(e.matches)
      mq.addEventListener("change", handler)
      return () => mq.removeEventListener("change", handler)
    }
    apply(theme === "dark")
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

  const isGuest = !isPending && mounted && !data

  return (
    <ErrorBoundary>
      <AuthContext.Provider value={{ user: data ?? null, loading: isPending || !mounted, isGuest, logout }}>
        {children}
      </AuthContext.Provider>
    </ErrorBoundary>
  )
}
