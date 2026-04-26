"use client"

import { useState } from "react"
import { trpc } from "@/lib/trpc"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Play, Plus, Trash2, Timer } from "lucide-react"
import { toast } from "sonner"

interface TemplateListProps {
  onStart: (type: "work" | "short_break" | "long_break", durationMinutes: number) => void
}

export function TemplateList({ onStart }: TemplateListProps) {
  const [open, setOpen] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [name, setName] = useState("")
  const [type, setType] = useState<"work" | "short_break" | "long_break">("work")
  const [duration, setDuration] = useState(25)

  const utils = trpc.useUtils()
  const { data: templates = [] } = trpc.templates.list.useQuery()
  const create = trpc.templates.create.useMutation({
    onSuccess: () => {
      utils.templates.list.invalidate()
      setCreateOpen(false)
      setName("")
      toast.success("Template saved")
    },
  })
  const remove = trpc.templates.delete.useMutation({
    onError: () => toast.error("Failed to delete template"),
    onSettled: () => utils.templates.list.invalidate(),
  })

  return (
    <Dialog open={createOpen} onOpenChange={setCreateOpen}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm" className="gap-2">
            <Timer className="h-4 w-4" />
            Templates
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-80 p-0" align="end">
          <div className="p-3 border-b flex items-center justify-between">
            <span className="text-sm font-medium">Templates</span>
            <DialogTrigger asChild>
              <Button size="sm" variant="ghost" className="h-7 gap-1">
                <Plus className="h-3 w-3" /> New
              </Button>
            </DialogTrigger>
          </div>
          {templates.length === 0 ? (
            <p className="text-sm text-muted-foreground p-4 text-center">
              No templates yet. Save your first one!
            </p>
          ) : (
            <div className="max-h-64 overflow-y-auto divide-y">
              {templates.map(t => (
                <div key={t.id} className="flex items-center justify-between p-3 hover:bg-muted/50">
                  <div>
                    <p className="text-sm font-medium">{t.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {t.type === "work" ? "Work" : t.type === "short_break" ? "Short Break" : "Long Break"} · {t.durationMinutes}m
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 w-7 p-0"
                      onClick={() => {
                        onStart(t.type as "work" | "short_break" | "long_break", t.durationMinutes)
                        setOpen(false)
                      }}
                    >
                      <Play className="h-3 w-3" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 w-7 p-0 text-destructive"
                      onClick={() => remove.mutate({ id: t.id })}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </PopoverContent>
      </Popover>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Save as Template</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>Template Name</Label>
            <Input
              className="mt-1"
              placeholder="e.g. Morning Focus"
              value={name}
              onChange={e => setName(e.target.value)}
            />
          </div>
          <div>
            <Label>Type</Label>
            <div className="flex gap-2 mt-1">
              {(["work", "short_break", "long_break"] as const).map(t => (
                <Button
                  key={t}
                  size="sm"
                  variant={type === t ? "default" : "outline"}
                  onClick={() => setType(t)}
                >
                  {t === "work" ? "Work" : t === "short_break" ? "Short Break" : "Long Break"}
                </Button>
              ))}
            </div>
          </div>
          <div>
            <Label>Duration (minutes)</Label>
            <Input
              className="mt-1"
              type="number"
              min={1}
              max={120}
              value={duration}
              onChange={e => setDuration(parseInt(e.target.value) || 25)}
            />
          </div>
          <Button
            className="w-full"
            disabled={!name.trim()}
            onClick={() => create.mutate({ name: name.trim(), type, durationMinutes: duration })}
          >
            Save Template
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
