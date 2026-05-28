"use client"

import { useState, useEffect, useRef, Component } from "react"
import { useRouter } from "next/navigation"
import { trpc, setGuestId, clearGuestId } from "@/lib/trpc"
import { createContext, useContext } from "react"
import { clearTimerState } from "@/lib/timer-persistence"
import { useQueryClient } from "@tanstack/react-query"
import { signOut } from "next-auth/react"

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

/** Inner component with access to tRPC utils for proper logout cleanup */
function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [mounted, setMounted] = useState(false)
  const isCreatingGuestRef = useRef(false)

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

  trpc.settings.get.useQuery(undefined, {
    staleTime: 60_000,
    enabled: mounted && !!data,
  })

  // Auto-guest bootstrap: when no user, create a guest and store ID in localStorage
  const createGuest = trpc.auth.createGuest.useMutation()
  const utils = trpc.useUtils()

  useEffect(() => {
    if (!mounted || isPending || data || isCreatingGuestRef.current) return

    isCreatingGuestRef.current = true

    createGuest.mutate(undefined, {
      onSuccess: async (guest) => {
        setGuestId(guest.id)
        await utils.auth.me.invalidate()
      },
      onError: (err) => {
        console.error("[auth] Auto-guest creation failed:", err)
        isCreatingGuestRef.current = false
      },
    })
  }, [mounted, isPending, data])

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)")
    const apply = (dark: boolean) => {
      document.documentElement.className = dark ? "dark" : "light"
    }
    apply(mq.matches)
    const handler = (e: MediaQueryListEvent) => apply(e.matches)
    mq.addEventListener("change", handler)
    return () => mq.removeEventListener("change", handler)
  }, [])

  useEffect(() => {
    if (isError) {
      console.error("[auth] Failed to fetch user session")
    }
  }, [isError])

  const logout = async () => {
    queryClient.clear()
    await signOut({ redirect: false })
    clearGuestId()
    clearTimerState()
    router.push("/timer")
    router.refresh()
  }

  return (
    <AuthContext.Provider value={{ user: data ?? null, loading: isPending || !mounted || (!data && isCreatingGuestRef.current), logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ErrorBoundary>
      <AuthProvider>{children}</AuthProvider>
    </ErrorBoundary>
  )
}
