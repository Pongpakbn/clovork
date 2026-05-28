"use client"

import { ReactNode } from "react"
import { useAuth } from "@/components/providers"
import { useLoginDialog } from "@/components/login-dialog-provider"
import { Button } from "@/components/ui/button"
import { LogIn } from "lucide-react"

interface GuestGateProps {
  children: ReactNode
  title: string
  description?: string
}

export function GuestGate({ children, title, description }: GuestGateProps) {
  const { isGuest } = useAuth()
  const { openLogin } = useLoginDialog()

  if (!isGuest) return <>{children}</>

  return (
    <div className="relative">
      <div className="pointer-events-none select-none blur-sm opacity-50 saturate-0">
        {children}
      </div>
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="bg-background/95 backdrop-blur-sm rounded-xl border border-border shadow-lg p-6 text-center max-w-xs space-y-3">
          <LogIn className="h-8 w-8 mx-auto text-muted-foreground" />
          <div>
            <p className="text-sm font-medium">{title}</p>
            {description && <p className="text-xs text-muted-foreground mt-1">{description}</p>}
          </div>
          <Button size="sm" onClick={() => openLogin(title)} className="w-full">Sign In</Button>
        </div>
      </div>
    </div>
  )
}
