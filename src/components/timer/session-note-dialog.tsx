"use client"

import { useState } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { trpc } from "@/lib/trpc"
import { cn } from "@/lib/utils"

const MOODS = [
  { emoji: "🔥", label: "In the zone" },
  { emoji: "😊", label: "Good" },
  { emoji: "😐", label: "Neutral" },
  { emoji: "😩", label: "Struggled" },
  { emoji: "💡", label: "Breakthrough" },
]

interface SessionNoteDialogProps {
  open: boolean
  onClose: () => void
  sessionId: string | null
}

export function SessionNoteDialog({ open, onClose, sessionId }: SessionNoteDialogProps) {
  const [note, setNote] = useState("")
  const [mood, setMood] = useState<string | null>(null)
  const utils = trpc.useUtils()

  const addNote = trpc.sessions.addNote.useMutation({
    onSuccess: () => {
      utils.sessions.listToday.invalidate()
      handleDismiss()
    },
  })

  const handleDismiss = () => {
    setNote("")
    setMood(null)
    onClose()
  }

  const handleSave = () => {
    if (!sessionId) { handleDismiss(); return }
    if (!note.trim() && !mood) { handleDismiss(); return }
    addNote.mutate({ id: sessionId, note: note.trim() || undefined, mood: mood ?? undefined })
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && handleDismiss()}>
      <DialogContent className="max-w-sm bg-background/95 backdrop-blur-2xl border-border">
        <DialogHeader>
          <DialogTitle className="text-center text-base">How was that session?</DialogTitle>
          <DialogDescription className="sr-only">Rate your mood and add a note about this session</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Mood selection */}
          <div className="flex justify-center gap-2">
            {MOODS.map(m => (
              <button
                key={m.emoji}
                onClick={() => setMood(mood === m.emoji ? null : m.emoji)}
                className={cn(
                  "flex flex-col items-center gap-1 p-2 rounded-xl transition-all",
                  mood === m.emoji
                    ? "bg-primary/10 ring-2 ring-primary scale-110"
                    : "hover:bg-accent"
                )}
                title={m.label}
              >
                <span className="text-2xl">{m.emoji}</span>
                <span className="text-[9px] text-muted-foreground">{m.label}</span>
              </button>
            ))}
          </div>

          {/* Note input */}
          <Input
            placeholder="Quick note (optional)..."
            value={note}
            onChange={e => setNote(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter") handleSave() }}
            maxLength={500}
            className="h-9 text-sm"
          />

          {/* Actions */}
          <div className="flex gap-2">
            <Button variant="ghost" className="flex-1" onClick={handleDismiss}>
              Skip
            </Button>
            <Button className="flex-1" onClick={handleSave} disabled={addNote.isPending}>
              Save
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
