"use client"

import { Sheet, SheetContent, SheetTrigger, SheetClose, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { SectionTrigger } from "@/components/timer/section-trigger"
import type { LucideIcon } from "lucide-react"
import { X } from "lucide-react"

interface SectionDrawerProps {
  icon: LucideIcon
  label: string
  children: React.ReactNode
}

export function SectionDrawer({ icon, label, children }: SectionDrawerProps) {
  return (
    <Sheet modal={false}>
      <SheetTrigger asChild>
        <SectionTrigger icon={icon} label={label} />
      </SheetTrigger>
      <SheetContent>
        <SheetHeader>
          <SheetTitle asChild>
            <h2 className="text-sm font-semibold">{label}</h2>
          </SheetTitle>
          <SheetDescription className="sr-only">{label} settings</SheetDescription>
          {/* ui/sheet ships no built-in close (unlike ui/dialog), so this
              custom X is required. */}
          <SheetClose asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8 -mr-2" aria-label="Close">
              <X className="h-4 w-4" />
            </Button>
          </SheetClose>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto scrollbar-hide px-5 py-5">{children}</div>
      </SheetContent>
    </Sheet>
  )
}
