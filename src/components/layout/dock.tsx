"use client"

import { LayoutGrid, Timer, BarChart3, Leaf, CalendarDays, Sun, Moon, Settings, LogOut, Download } from "lucide-react"
import { useTheme } from "next-themes"
import { useState, useEffect } from "react"
import { motion } from "framer-motion"
import { useAuth } from "@/components/providers"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"

export type DockPage = "board" | "timer" | "calendar" | "stats" | "garden" | "settings" | null

const dockItems: { id: DockPage; label: string; icon: typeof Timer }[] = [
  { id: "board", label: "Board", icon: LayoutGrid },
  { id: "calendar", label: "Calendar", icon: CalendarDays },
  { id: "stats", label: "Stats", icon: BarChart3 },
  { id: "garden", label: "Garden", icon: Leaf },
]

interface DockProps {
  activePage: DockPage
  onPageChange: (page: DockPage) => void
}

function InstallButton() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [hidden, setHidden] = useState(false)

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
    }
  }

  return (
    <button
      onClick={handleInstall}
      className="flex items-center justify-center h-9 w-9 rounded-xl text-foreground/50 hover:text-foreground/80 hover:bg-foreground/5 transition-all"
    >
      <Download className="h-4 w-4" />
    </button>
  )
}

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>
}

export function Dock({ activePage, onPageChange }: DockProps) {
  const { theme, setTheme } = useTheme()
  const { logout } = useAuth()
  const [mounted, setMounted] = useState(false)

  useEffect(() => setMounted(true), [])

  const cycleTheme = () => {
    setTheme(theme === "dark" ? "light" : "dark")
  }

  return (
    <TooltipProvider delayDuration={300}>
      {/* Main dock */}
      <motion.div 
        initial={{ y: 100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1 px-3 py-2 rounded-2xl bg-background/60 backdrop-blur-2xl border border-white/10 shadow-2xl"
      >
        {dockItems.map(({ id, label, icon: Icon }) => {
          const isActive = activePage === id
          return (
            <Tooltip key={id}>
              <TooltipTrigger asChild>
                <button
                  onClick={() => onPageChange(isActive ? null : id)}
                  className={`
                    relative flex items-center justify-center h-10 w-10 rounded-xl transition-all duration-300
                    ${isActive
                      ? "bg-primary/20 text-primary ring-1 ring-primary/30"
                      : "text-muted-foreground hover:text-foreground hover:bg-white/10"
                    }
                  `}
                >
                  <Icon className={`h-5 w-5 transition-transform duration-300 ${isActive ? 'scale-110' : ''}`} />
                  {isActive && (
                    <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 h-1 w-1 rounded-full bg-primary shadow-[0_0_8px_rgba(var(--primary),0.5)]" />
                  )}
                </button>
              </TooltipTrigger>
              <TooltipContent side="top" className="bg-popover/80 backdrop-blur-md">
                {label}
              </TooltipContent>
            </Tooltip>
          )
        })}

        {/* Divider */}
        <div className="w-px h-6 bg-border mx-1" />

        {/* Settings */}
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              onClick={() => onPageChange(activePage === "settings" ? null : "settings")}
              className={`
                flex items-center justify-center h-10 w-10 rounded-xl transition-all duration-200
                ${activePage === "settings"
                  ? "bg-primary/20 text-primary scale-110"
                  : "text-muted-foreground hover:text-foreground hover:bg-accent"
                }
              `}
            >
              <Settings className="h-5 w-5" />
            </button>
          </TooltipTrigger>
          <TooltipContent side="top">
            Settings
          </TooltipContent>
        </Tooltip>
      </motion.div>

      {/* Corner controls — top right */}
      <div className="fixed top-6 right-6 z-40 flex items-center gap-2 p-1 rounded-2xl bg-background/40 backdrop-blur-md border border-white/5 shadow-sm">
        {mounted && (
          <button
            onClick={cycleTheme}
            className="flex items-center justify-center h-9 w-9 rounded-xl text-foreground/50 hover:text-foreground/80 hover:bg-foreground/5 transition-all"
            title={theme === "dark" ? "Switch to light" : "Switch to dark"}
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        )}
        <InstallButton />
        <button
          onClick={logout}
          className="flex items-center justify-center h-9 w-9 rounded-xl text-foreground/50 hover:text-foreground/80 hover:bg-foreground/5 transition-all"
          title="Logout"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </TooltipProvider>
  )
}
