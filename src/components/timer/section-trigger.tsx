"use client"

import type { ComponentPropsWithRef } from "react"
import { Button } from "@/components/ui/button"
import type { LucideIcon } from "lucide-react"
import { DOCK_CIRCLE } from "@/components/timer/dock-styles"

/**
 * The icon-pill trigger button shared by the settings section containers.
 * Must forward props + ref: Radix Trigger `asChild` merges its onClick /
 * data-state / aria props into the child element, and dropping them (as a
 * bare `{ icon, label }` destructure does) leaves the trigger inert — it
 * renders but never opens anything.
 */
export function SectionTrigger({
  icon: Icon,
  label,
  ...props
}: ComponentPropsWithRef<"button"> & { icon: LucideIcon; label: string }) {
  return (
    <div className="flex flex-col items-center gap-0.5">
      <Button variant="ghost" size="icon" className={DOCK_CIRCLE} aria-label={label} {...props}>
        <Icon className="h-5 w-5" />
      </Button>
      <span aria-hidden className="text-[11px] font-medium text-muted-foreground">
        {label}
      </span>
    </div>
  )
}
