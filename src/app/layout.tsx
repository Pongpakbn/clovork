import type { Metadata } from "next"
import { Geist, Geist_Mono, Bebas_Neue } from "next/font/google"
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

const bebasNeue = Bebas_Neue({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-bebas-neue",
  display: "swap",
})

export const metadata: Metadata = {
  title: "Poromodo",
  description: "Gamified Pomodoro timer with task management and productivity statistics",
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
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <meta name="theme-color" content="#09090b" />
        <script dangerouslySetInnerHTML={{ __html: `
          try {
            var dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
            document.documentElement.className = dark ? 'dark' : 'light';
          } catch(e) {
            document.documentElement.className = 'dark';
          }
        `}} />
      </head>
      <body className={`${geistSans.variable} ${geistMono.variable} ${bebasNeue.variable} h-screen overflow-hidden font-sans antialiased`}>
          <TRPCProvider>
            <ErrorBoundary>
              <Providers>
                {children}
              </Providers>
            </ErrorBoundary>
            <Toaster />
          </TRPCProvider>
      </body>
    </html>
  )
}
