"use client"

import type { ComponentPropsWithRef } from "react"
import { Button } from "@/components/ui/button"
import type { LucideIcon } from "lucide-react"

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
    <Button
      variant="ghost"
      size="icon"
      className="h-9 w-9 sm:h-11 sm:w-11 rounded-xl text-muted-foreground hover:text-foreground hover:bg-accent transition-all"
      aria-label={label}
      {...props}
    >
      <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
    </Button>
  )
}
