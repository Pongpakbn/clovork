import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/** The titled group wrapper shared by the settings sections. */
export function SettingsGroup({ title, className, children }: { title: string; className?: string; children: ReactNode }) {
  return (
    <div className={cn("space-y-3", className)}>
      <h3 className="text-[11px] font-semibold text-muted-foreground/50 uppercase tracking-widest">{title}</h3>
      {children}
    </div>
  )
}
