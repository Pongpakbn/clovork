"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { LayoutGrid, Timer, Settings, BarChart3, LogOut, User, Leaf } from "lucide-react"
import { useAuth } from "@/components/providers"
import { Button } from "@/components/ui/button"

const navItems = [
  { href: "/board", label: "Board", icon: LayoutGrid },
  { href: "/timer", label: "Timer", icon: Timer },
  { href: "/stats", label: "Stats", icon: BarChart3 },
  { href: "/garden", label: "Garden", icon: Leaf },
  { href: "/settings", label: "Settings", icon: Settings },
]

export function Sidebar() {
  const pathname = usePathname()
  const { user, logout } = useAuth()

  return (
    <aside className="w-16 hover:w-64 transition-all duration-200 border-r bg-card flex flex-col py-4 group overflow-hidden">
      <div className="px-3 mb-6">
        <h1 className="text-xl font-bold text-primary truncate opacity-0 group-hover:opacity-100 transition-opacity">
          Poromodo
        </h1>
      </div>

      <nav className="flex flex-col gap-1 px-2 flex-1">
        {navItems.map(({ href, label, icon: Icon }) => {
          const isActive = pathname === href
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                isActive
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
              )}
            >
              <Icon className="h-5 w-5 shrink-0" />
              <span className="truncate opacity-0 group-hover:opacity-100 transition-opacity">
                {label}
              </span>
            </Link>
          )
        })}
      </nav>

      {/* User section */}
      <div className="px-3 border-t pt-4 mt-2">
        <div className="flex items-center gap-3 mb-3 opacity-0 group-hover:opacity-100 transition-opacity">
          <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center shrink-0">
            <User className="h-4 w-4 text-muted-foreground" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium truncate">{user?.name ?? user?.email}</p>
            <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
          </div>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={logout}
          className="w-full justify-start gap-2 text-muted-foreground hover:text-foreground opacity-0 group-hover:opacity-100 transition-opacity"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span className="truncate">Logout</span>
        </Button>
      </div>
    </aside>
  )
}
