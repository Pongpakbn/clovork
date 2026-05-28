"use client"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { httpBatchLink } from "@trpc/client"
import { createTRPCReact } from "@trpc/react-query"
import { useState } from "react"
import type { AppRouter } from "@/server/trpc/router"

export const trpc = createTRPCReact<AppRouter>()

function getBaseUrl() {
  if (typeof window !== "undefined") return ""
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`
  return `http://localhost:${process.env.PORT ?? 3000}`
}

const GUEST_ID_KEY = "poromodo_guest_id"

export function getGuestId(): string | null {
  if (typeof window === "undefined") return null
  return localStorage.getItem(GUEST_ID_KEY)
}

export function setGuestId(id: string) {
  localStorage.setItem(GUEST_ID_KEY, id)
}

export function clearGuestId() {
  localStorage.removeItem(GUEST_ID_KEY)
}

// Wrap fetch to always include credentials + guest ID header
const fetchWithCredentials: typeof fetch = (input, init) => {
  const headers = new Headers(init?.headers)
  const guestId = getGuestId()
  if (guestId) {
    headers.set("x-guest-id", guestId)
  }
  return fetch(input, { ...init, credentials: "include", headers })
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

  const [trpcClient] = useState(() => {
    const client = trpc.createClient({
      links: [
        httpBatchLink({
          url: `${getBaseUrl()}/api/trpc`,
          fetch: fetchWithCredentials,
        }),
      ],
    })
    return client
  })

  return (
    <trpc.Provider client={trpcClient} queryClient={queryClient}>
      <QueryClientProvider client={queryClient}>
        {children}
      </QueryClientProvider>
    </trpc.Provider>
  )
}
