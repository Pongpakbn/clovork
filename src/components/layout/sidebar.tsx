"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { LayoutGrid, Timer, Settings, BarChart3, LogOut, Leaf, Download, Sun, Moon, Monitor, CalendarDays } from "lucide-react"
import { useAuth } from "@/components/providers"
import { useTheme } from "next-themes"
import { useState, useEffect } from "react"

const navItems = [
  { href: "/board", label: "Board", icon: LayoutGrid },
  { href: "/timer", label: "Timer", icon: Timer },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/stats", label: "Stats", icon: BarChart3 },
  { href: "/garden", label: "Garden", icon: Leaf },
  { href: "/settings", label: "Settings", icon: Settings },
]

function InstallButton() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [hidden, setHidden] = useState(false)
  const [showHint, setShowHint] = useState(false)

  useEffect(() => {
    if (window.matchMedia("(display-mode: standalone)").matches) {
      setHidden(true)
      return
    }
    const handler = (e: Event) => {
      e.preventDefault()
      setDeferredPrompt(e as BeforeInstallPromptEvent)
    }
    window.addEventListener("beforeinstallprompt", handler)
    return () => window.removeEventListener("beforeinstallprompt", handler)
  }, [])

  if (hidden) return null

  const handleInstall = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt()
      const { outcome } = await deferredPrompt.userChoice
      if (outcome === "accepted") setHidden(true)
      setDeferredPrompt(null)
    } else {
      setShowHint(true)
    }
  }

  return (
    <div className="relative">
      <button
        onClick={handleInstall}
        className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
      >
        <Download className="h-4 w-4" />
        <span className="hidden sm:inline">Install</span>
      </button>
      {showHint && (
        <div className="absolute top-full right-0 mt-2 w-56 p-3 rounded-lg bg-card border shadow-lg text-xs text-muted-foreground z-50">
          <p className="font-medium text-foreground mb-1">Install Poromodo</p>
          <p>Click the <strong>install icon</strong> in the browser address bar, or go to <strong>menu (⋮) → Install app</strong></p>
          <button
            onClick={() => setShowHint(false)}
            className="mt-2 text-primary hover:underline"
          >
            Got it
          </button>
        </div>
      )}
    </div>
  )
}

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>
}

export function Sidebar() {
  const pathname = usePathname()
  const { user, logout } = useAuth()
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)

  useEffect(() => setMounted(true), [])

  const cycleTheme = () => {
    setTheme(theme === "dark" ? "light" : "dark")
  }

  return (
    <header className="h-14 border-b border-white/10 bg-card/80 backdrop-blur-xl flex items-center px-4 shrink-0">
      <div className="flex items-center gap-3">
        <h1 className="text-lg font-bold text-primary">Poromodo</h1>
      </div>

      <nav className="flex items-center gap-1 mx-auto">
        {navItems.map(({ href, label, icon: Icon }) => {
          const isActive = pathname === href
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors",
                isActive
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
              )}
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
            </Link>
          )
        })}
      </nav>

      <div className="flex items-center gap-2">
        <InstallButton />
        {mounted && (
          <button
            onClick={cycleTheme}
            className="flex items-center justify-center h-8 w-8 rounded-lg text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
            title={theme === "dark" ? "Switch to light" : "Switch to dark"}
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        )}
        <span className="text-sm text-muted-foreground hidden sm:inline">{user?.name ?? user?.email}</span>
        <button
          onClick={logout}
          className="flex items-center gap-1.5 px-2 py-1 rounded-lg text-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
        >
          <LogOut className="h-4 w-4" />
          <span className="hidden sm:inline">Logout</span>
        </button>
      </div>
    </header>
  )
}
