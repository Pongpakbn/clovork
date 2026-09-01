import type { Metadata } from "next"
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

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        {/* Track the OS color scheme (the same signal theme-init.js and
            Providers use) so browser chrome matches in light mode too. */}
        <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#09090b" />
        <meta name="theme-color" media="(prefers-color-scheme: light)" content="#ffffff" />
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
