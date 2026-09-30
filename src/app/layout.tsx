import type { Metadata, Viewport } from "next"
import { Geist, Geist_Mono, Bebas_Neue } from "next/font/google"
import "./globals.css"
import { Providers } from "@/components/providers"
import { Toaster } from "@/components/ui/sonner"
import { ErrorBoundary } from "@/components/error-boundary"

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
})

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
})

const bebasNeue = Bebas_Neue({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-bebas-neue",
  display: "swap",
})

export const metadata: Metadata = {
  title: "Clovork",
  description: "A calm, focused Pomodoro timer with ambient sounds, breathing exercises, and themes",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Clovork",
  },
  icons: {
    icon: [
      { url: "/clovork.png", type: "image/png" },
    ],
    apple: "/clovork.png",
  },
  other: {
    "mobile-web-app-capable": "yes",
  },
}

// The Metadata API owns <head> — hand-written <meta> tags in the layout's
// <head> are against the framework convention (themeColor in `metadata` has
// been deprecated since v14; it belongs in the viewport export).
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
  ],
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        {/* No-flash theme script. React 19 treats an <script async src> as a
            hoistable Resource, so it is hoisted into <head> and is the one
            warning-free way to load executable JS from a component. Sync or
            inline <script> tags always log "Encountered a script tag..." and
            can break hydration, and next/script's beforeInteractive renders a
            non-resource script, so the external async file is the right call. */}
        <script async src="/theme-init.js" />
      </head>
      <body className={`${geistSans.variable} ${geistMono.variable} ${bebasNeue.variable} h-screen overflow-hidden font-sans antialiased`}>
            <ErrorBoundary>
              <Providers>
                {children}
              </Providers>
            </ErrorBoundary>
            <Toaster />
      </body>
    </html>
  )
}
