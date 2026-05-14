"use client"
import { motion, AnimatePresence } from "framer-motion"

import { useState, useRef, useEffect } from "react"
import { Plus } from "lucide-react"
import { trpc } from "@/lib/trpc"
import { toast } from "sonner"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

// Module-level ref — single source of truth across the app
const _setOpenRef = { current: null as ((open: boolean) => void) | null }

interface QuickCaptureButtonProps {
  onOpenChange?: (open: boolean) => void
  forceOpen?: boolean
}

export function QuickCaptureButton({ onOpenChange, forceOpen }: QuickCaptureButtonProps) {
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)

  const { data: columns = [] } = trpc.columns.list.useQuery()
  const { data: tasksData } = trpc.tasks.list.useInfiniteQuery({ limit: 200 }, { getNextPageParam: (p) => p.nextCursor })
  const tasks = tasksData?.pages.flatMap(p => p.items) ?? []
  const createTask = trpc.tasks.create.useMutation({
    onSuccess: () => {
      setTitle("")
      setOpen(false)
      toast.success("Task added to inbox")
    },
    onError: () => {
      toast.error("Failed to add task")
    },
  })

  // Expose open state to parent (for keyboard shortcut)
  useEffect(() => {
    onOpenChange?.(open)
  }, [open, onOpenChange])

  // Auto-focus input when opened
  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 0)
    }
  }, [open])

  const setOpenRef = useRef<((open: boolean) => void) | null>(null)

  // Sync with forceOpen prop
  useEffect(() => {
    if (forceOpen !== undefined) {
      setOpenRef.current?.(forceOpen)
    }
  }, [forceOpen])

  // Register this instance for global trigger
  useEffect(() => {
    _setOpenRef.current = setOpen
    setOpenRef.current = setOpen
    return () => {
      if (_setOpenRef.current === setOpen) _setOpenRef.current = null
    }
  }, [setOpen])

  const handleSubmit = () => {
    if (!title.trim()) return

    // Find inbox column or use first column
    const inboxColumn = columns.find(c =>
      c.title.toLowerCase() === "inbox"
    ) ?? columns[0]

    if (!inboxColumn) {
      toast.error("No columns found. Create a board first.")
      return
    }

    const columnTasks = tasks.filter(t => t.columnId === inboxColumn.id)
    const lastPosition = columnTasks.length > 0
      ? Math.max(...columnTasks.map(t => t.position)) + 1
      : 0

    createTask.mutate({
      title: title.trim(),
      columnId: inboxColumn.id,
      position: lastPosition,
    })
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault()
      handleSubmit()
    } else if (e.key === "Escape") {
      setOpen(false)
      setTitle("")
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <motion.button
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          className="flex h-10 w-10 items-center justify-center rounded-xl text-muted-foreground hover:text-foreground hover:bg-accent transition-all"
          aria-label="Quick capture"
          title="Quick Capture"
        >
          <Plus className="h-6 w-6" />
        </motion.button>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="end"
        sideOffset={12}
        className="w-80 p-0 bg-background/80 backdrop-blur-2xl border-border shadow-2xl rounded-2xl overflow-hidden"
      >
        <div className="p-4">
          <p className="text-xs font-medium text-muted-foreground mb-3">
            Quick capture
          </p>
          <input
            ref={inputRef}
            type="text"
            value={title}
            onChange={e => setTitle(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="What needs to be done?"
            className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
          />
          <div className="flex justify-end gap-2 mt-3">
            <button
              onClick={() => { setOpen(false); setTitle("") }}
              className="px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={!title.trim() || createTask.isPending}
              className="px-3 py-1.5 text-xs bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50 transition-colors"
            >
              {createTask.isPending ? "Adding..." : "Add task"}
            </button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}

// Global trigger for quick capture (used by keyboard shortcut hook)
export function triggerQuickCapture() {
  setTimeout(() => _setOpenRef.current?.(true), 0)
}