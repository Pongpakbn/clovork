"use client"

import { useState, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { trpc, setGuestId, clearGuestId } from "@/lib/trpc"
import { createContext, useContext } from "react"
import { clearTimerState } from "@/lib/timer-persistence"
import { migratePoromodoKeys } from "@/lib/migrate-storage"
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

/** Inner component with access to tRPC utils for proper logout cleanup */
function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [mounted, setMounted] = useState(false)
  const guestCreatedRef = useRef(false)

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true)

    // One-time migration: rename old poromodo_* localStorage keys → clovork_*
    migratePoromodoKeys()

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
    if (!mounted || isPending || data || guestCreatedRef.current) return

    guestCreatedRef.current = true

    createGuest.mutate(undefined, {
      onSuccess: async (guest) => {
        setGuestId(guest.id)
        await utils.auth.me.invalidate()
      },
      onError: (err) => {
        console.error("[auth] Auto-guest creation failed:", err)
        guestCreatedRef.current = false
      },
    })
  }, [mounted, isPending, data, createGuest, utils.auth.me])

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
    <AuthContext.Provider value={{ user: data ?? null, loading: isPending || !mounted || (!data && createGuest.isPending), logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function Providers({ children }: { children: React.ReactNode }) {
  return <AuthProvider>{children}</AuthProvider>
}
