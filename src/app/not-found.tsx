import Link from "next/link"

// Framework convention for unmatched URLs (and notFound() calls) — without
// this, 404s get Next's unbranded default page.
export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen gap-4 p-8 text-center">
      <h2 className="text-lg font-semibold">Page not found</h2>
      <p className="text-sm text-muted-foreground">That page doesn&apos;t exist.</p>
      <Link
        href="/timer"
        className="px-4 py-2 rounded-md bg-primary text-primary-foreground hover:bg-primary/90"
      >
        Back to the timer
      </Link>
    </div>
  )
}
