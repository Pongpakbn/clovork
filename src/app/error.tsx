"use client"

import { useEffect } from "react"
import { Button } from "@/components/ui/button"

// Route-level error boundary — the framework convention for rendering errors
// in a segment. The class-based <ErrorBoundary> in layout.tsx only catches
// client render errors; SSR/streaming failures surface here instead.
export default function Error({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string }
  unstable_retry: () => void
}) {
  useEffect(() => {
    console.error("[app/error]", error)
  }, [error])

  return (
    <div className="flex flex-col items-center justify-center min-h-screen gap-6 p-8 text-center">
      <div className="space-y-2">
        <h2 className="text-lg font-semibold text-destructive">Something went wrong</h2>
        <p className="text-sm text-muted-foreground max-w-md">
          {error?.message ?? "An unexpected error occurred."}
        </p>
      </div>
      <Button variant="outline" onClick={() => unstable_retry()}>
        Try again
      </Button>
    </div>
  )
}
