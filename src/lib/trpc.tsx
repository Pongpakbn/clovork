"use client"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { httpBatchLink } from "@trpc/client"
import { createTRPCReact } from "@trpc/react-query"
import { useState, useEffect, useRef } from "react"
import type { AppRouter } from "@/server/trpc/router"

export const trpc = createTRPCReact<AppRouter>()

function getBaseUrl() {
  if (typeof window !== "undefined") return ""
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`
  return `http://localhost:${process.env.PORT ?? 3000}`
}

export function TRPCProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 5 * 1000,
        refetchOnWindowFocus: false,
      },
    },
  }))

  const tokenRef = useRef("")
  const [trpcClient] = useState(() => {
    const client = trpc.createClient({
      links: [
        httpBatchLink({
          url: `${getBaseUrl()}/api/trpc`,
          headers() {
            return tokenRef.current ? { Authorization: `Bearer ${tokenRef.current}` } : {}
          },
        }),
      ],
    })
    return client
  })

  const updateToken = () => {
    tokenRef.current = localStorage.getItem("auth_token") ?? ""
  }

  // Read token from localStorage after hydration and keep it in sync
  useEffect(() => {
    updateToken()
    window.addEventListener("storage", updateToken)
    const originalSetItem = localStorage.setItem.bind(localStorage)
    localStorage.setItem = (key: string, value: string) => {
      originalSetItem(key, value)
      if (key === "auth_token") updateToken()
    }
    return () => {
      window.removeEventListener("storage", updateToken)
      localStorage.setItem = originalSetItem
    }
  }, [])

  return (
    <trpc.Provider client={trpcClient} queryClient={queryClient}>
      <QueryClientProvider client={queryClient}>
        {children}
      </QueryClientProvider>
    </trpc.Provider>
  )
}
