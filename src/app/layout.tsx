import type { Metadata } from "next"
import { Geist, Geist_Mono } from "next/font/google"
import { ThemeProvider as NextThemesProvider } from "next-themes"
import "./globals.css"
import { Providers } from "@/components/providers"
import { TRPCProvider } from "@/lib/trpc"
import { Toaster } from "@/components/ui/sonner"
import { ErrorBoundary } from "@/components/error-boundary"

export const dynamic = "force-dynamic"

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
})

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
})

export const metadata: Metadata = {
  title: "Poromodo",
  description: "Gamified Pomodoro timer with task management, virtual garden, and productivity statistics",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Poromodo",
  },
  icons: {
    icon: [
      { url: "/duckangry.png", type: "image/png" },
    ],
    apple: "/duckangry.png",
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
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta name="theme-color" content="#09090b" media="(prefers-color-scheme: dark)" />
        <meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)" />
      </head>
      <body className={`${geistSans.variable} ${geistMono.variable} h-screen overflow-hidden font-sans antialiased`}>
        <NextThemesProvider attribute="class" defaultTheme="system" enableSystem>
          <TRPCProvider>
            <ErrorBoundary>
              <Providers>
                {children}
              </Providers>
            </ErrorBoundary>
            <Toaster />
          </TRPCProvider>
        </NextThemesProvider>
      </body>
    </html>
  )
}
