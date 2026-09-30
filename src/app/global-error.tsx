"use client"

// Root-layout-level error fallback — replaces the root layout when it itself
// fails, so it must define its own <html>/<body> and cannot export metadata.

export default function GlobalError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string }
  unstable_retry: () => void
}) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", background: "#09090b", color: "#fafafa", minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ textAlign: "center", display: "flex", flexDirection: "column", gap: "1rem", padding: "2rem" }}>
          <h2 style={{ fontSize: "1.1rem", color: "#f87171" }}>Something went wrong</h2>
          <p style={{ fontSize: "0.875rem", color: "#a1a1aa" }}>
            {error?.message ?? "An unexpected error occurred."}
          </p>
          <button
            onClick={() => unstable_retry()}
            style={{
              padding: "0.5rem 1rem",
              borderRadius: "0.375rem",
              border: "1px solid #27272a",
              background: "transparent",
              color: "#fafafa",
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  )
}
