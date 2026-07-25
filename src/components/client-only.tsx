"use client"

import { useSyncExternalStore, type ReactNode } from "react"

export function LoadingSpinner() {
  return (
    <div className="flex items-center justify-center p-12">
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary/20 border-t-primary" />
    </div>
  )
}

const emptySubscribe = () => () => {}

/**
 * True only on the client after hydration. Uses `useSyncExternalStore` (the
 * React-recommended hydration-safe primitive) rather than setState-in-effect.
 */
function useIsClient() {
  return useSyncExternalStore(emptySubscribe, () => true, () => false)
}

/**
 * Renders children only after the client has mounted. Used to wrap page
 * content that derives from `new Date()` or localStorage, where the
 * server-rendered (build-time) HTML would otherwise differ from the client
 * and trigger a hydration mismatch.
 */
export function ClientOnly({ children, fallback }: { children: ReactNode; fallback?: ReactNode }) {
  return useIsClient() ? <>{children}</> : (fallback ?? <LoadingSpinner />)
}
