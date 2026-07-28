"use client"

import { Sheet, SheetContent, SheetTrigger, SheetClose, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import type { LucideIcon } from "lucide-react"
import { X } from "lucide-react"

interface SectionDrawerProps {
  icon: LucideIcon
  label: string
  children: React.ReactNode
}

export function SectionDrawer({ icon: Icon, label, children }: SectionDrawerProps) {
  return (
    <Sheet modal={false}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="h-9 w-9 sm:h-11 sm:w-11 rounded-xl text-muted-foreground hover:text-foreground hover:bg-accent transition-all"
          aria-label={label}
        >
          <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
        </Button>
      </SheetTrigger>
      <SheetContent>
        <SheetHeader>
          <SheetTitle asChild>
            <h2 className="text-sm font-semibold">{label}</h2>
          </SheetTitle>
          <SheetDescription className="sr-only">{label} settings</SheetDescription>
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
