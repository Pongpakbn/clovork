"use client"

import {
  Dialog,
  DialogContent,
  DialogTrigger,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import type { LucideIcon } from "lucide-react"

interface SectionDialogProps {
  icon: LucideIcon
  label: string
  children: React.ReactNode
}

/**
 * Centered modal dialog. The mirror of SectionDrawer — same trigger styling so
 * the control pill stays consistent, but opens as a centered, modal dialog with
 * an overlay (closes via outside click, Escape, or the built-in X button).
 */
export function SectionDialog({ icon: Icon, label, children }: SectionDialogProps) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="h-9 w-9 sm:h-11 sm:w-11 rounded-xl text-muted-foreground hover:text-foreground hover:bg-accent transition-all"
          aria-label={label}
        >
          <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-sm font-semibold">{label}</DialogTitle>
          <DialogDescription className="sr-only">{label} settings</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col items-center">{children}</div>
      </DialogContent>
    </Dialog>
  )
}
