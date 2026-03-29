"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { ThemeProvider as NextThemesProvider } from "next-themes"
import { TRPCProvider } from "@/lib/trpc"

interface User {
  id: string
  email: string
  name: string | null
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const router = useRouter()

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const res = await fetch("/api/auth/me")
        const data = await res.json()
        setUser(data.user)
      } catch {
        setUser(null)
      } finally {
        setLoading(false)
      }
    }
    checkAuth()
  }, [])

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" })
    setUser(null)
    router.push("/login")
    router.refresh()
  }

  return (
    <NextThemesProvider attribute="class" defaultTheme="system" enableSystem>
      <TRPCProvider>
        <AuthContext.Provider value={{ user, loading, logout, refresh: () => {
          fetch("/api/auth/me").then(r => r.json()).then(d => setUser(d.user))
        } }}>
          {children}
        </AuthContext.Provider>
      </TRPCProvider>
    </NextThemesProvider>
  )
}

import { createContext, useContext } from "react"

interface AuthContextValue {
  user: User | null
  loading: boolean
  logout: () => void
  refresh: () => void
}

export const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  logout: () => {},
  refresh: () => {},
})

export const useAuth = () => useContext(AuthContext)
