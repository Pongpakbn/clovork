"use client"

import {
  Dialog,
  DialogContent,
  DialogTrigger,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { SectionTrigger } from "@/components/timer/section-trigger"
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
export function SectionDialog({ icon, label, children }: SectionDialogProps) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <SectionTrigger icon={icon} label={label} />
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
