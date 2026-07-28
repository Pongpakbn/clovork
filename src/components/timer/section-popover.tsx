"use client"

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Button } from "@/components/ui/button"
import type { LucideIcon } from "lucide-react"

interface SectionPopoverProps {
  icon: LucideIcon
  label: string
  children: React.ReactNode
}

export function SectionPopover({ icon: Icon, label, children }: SectionPopoverProps) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="h-9 w-9 sm:h-11 sm:w-11 rounded-xl text-muted-foreground hover:text-foreground hover:bg-accent transition-all"
          aria-label={label}
        >
          <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-[min(92vw,26rem)] max-h-[min(90vh,40rem)] overflow-y-auto scrollbar-hide p-0"
        align="end"
        side="top"
      >
        <div className="px-5 pt-5 pb-2 sticky top-0 bg-popover z-10">
          <h2 className="text-sm font-semibold">{label}</h2>
        </div>
        <div className="px-5 pb-5">{children}</div>
      </PopoverContent>
    </Popover>
  )
}
