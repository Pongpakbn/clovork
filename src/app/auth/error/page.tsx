import type { Metadata } from "next"

export const metadata: Metadata = { robots: { index: false, follow: false } }

// Where the auth routes send someone when sign-in could not finish (expired or reused link, lost transaction).
export default function AuthErrorPage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="max-w-sm text-center">
        <h1 className="text-xl font-semibold">This sign-in link no longer works</h1>
        <p className="mt-2 text-sm text-muted-foreground">The link expired or was already used. Sign in again to continue.</p>
        {/* A route handler that redirects off-site: it needs a full navigation, not <Link>. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/auth/login" className="mt-4 inline-block rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground">
          Sign in again
        </a>
      </div>
    </main>
  )
}
