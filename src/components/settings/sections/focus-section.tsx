"use client"

import { useState } from "react"
import dynamic from "next/dynamic"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Wind } from "lucide-react"

const BreathingExercise = dynamic(() => import("@/components/timer/breathing-exercise").then(m => ({ default: m.BreathingExercise })), { ssr: false })

export function FocusSection() {
  const [open, setOpen] = useState(false)

  return (
    <>
      <div className="space-y-6 pb-8">
        <h3 className="text-[11px] font-semibold text-muted-foreground/50 uppercase tracking-widest">Focus Tools</h3>
        <Button variant="outline" className="gap-2 w-full" onClick={() => setOpen(true)}>
          <Wind className="h-4 w-4" /> Breathing Exercise
        </Button>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-center">Breathing Exercise</DialogTitle>
            <DialogDescription className="sr-only">Follow the breathing pattern to relax</DialogDescription>
          </DialogHeader>
          <div className="flex justify-center py-4">
            <BreathingExercise onComplete={() => setOpen(false)} />
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
