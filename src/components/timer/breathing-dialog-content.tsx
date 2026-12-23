"use client"

import { useRef } from "react"
import { Wind } from "lucide-react"
import { DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { FocusSection } from "@/components/settings/sections/focus-section"

export function BreathingDialogContent({ onComplete }: { onComplete?: () => void }) {
  // The dialog can open by itself, without a trigger for Radix to return focus to.
  const returnFocusRef = useRef<Element | null>(null)

  return (
    <DialogContent
      onOpenAutoFocus={() => { returnFocusRef.current = document.activeElement }}
      onCloseAutoFocus={() => { (returnFocusRef.current as HTMLElement | null)?.focus() }}
      className="w-[calc(100%-1.5rem)] max-w-[440px] max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-[28px] border-white/10 bg-[#111c19] p-5 text-[#edf5f0] shadow-[0_24px_100px_rgba(0,0,0,0.5)] sm:rounded-[32px] sm:p-7 [&>button]:right-5 [&>button]:top-5 [&>button]:text-[#a3b8ae]"
    >
      <DialogHeader className="space-y-2 text-left">
        <div className="mb-1 flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.22em] text-[#98b8a9]">
          <Wind className="size-4" aria-hidden="true" />
          4–7–8 breathing
        </div>
        <DialogTitle className="text-[27px] font-medium tracking-[-0.035em]">A moment to reset.</DialogTitle>
        <DialogDescription className="text-[13px] leading-relaxed text-[#9aada3]">
          Follow the circle, one breath at a time.
        </DialogDescription>
      </DialogHeader>
      <FocusSection onComplete={onComplete} />
    </DialogContent>
  )
}
