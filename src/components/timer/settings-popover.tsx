"use client"

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Button } from "@/components/ui/button"
import { SettingsLayout } from "@/components/settings/settings-layout"
import { Cog } from "lucide-react"

export function SettingsPopover() {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="h-9 w-9 sm:h-11 sm:w-11 rounded-xl text-muted-foreground hover:text-foreground hover:bg-accent transition-all"
          aria-label="Settings"
        >
          <Cog className="h-4 w-4 sm:h-5 sm:w-5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-[min(92vw,40rem)] h-[min(80vh,34rem)] p-0"
        align="end"
        side="top"
      >
        <SettingsLayout />
      </PopoverContent>
    </Popover>
  )
}
