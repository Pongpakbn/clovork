"use client"
import { motion, AnimatePresence } from "framer-motion"
import { useState, useRef, useEffect, useMemo } from "react"
import { ListTodo, Plus, X, ChevronDown, CheckCircle2, Circle } from "lucide-react"
import { trpc } from "@/lib/trpc"
import { toast } from "sonner"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"

interface TaskPanelProps {
  linkedTaskId?: string | null
  onSelectTask?: (id: string | null) => void
}

export function TaskPanel({ linkedTaskId, onSelectTask }: TaskPanelProps) {
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)

  const { data: columns = [] } = trpc.columns.list.useQuery()
  const { data: tasksData } = trpc.tasks.list.useInfiniteQuery(
    { limit: 200 },
    { getNextPageParam: (p) => p.nextCursor }
  )
  const tasks = useMemo(
    () => tasksData?.pages.flatMap((p) => p.items) ?? [],
    [tasksData]
  )

  const utils = trpc.useUtils()

  const createTask = trpc.tasks.create.useMutation({
    onSuccess: () => {
      setTitle("")
      toast.success("Task added")
      utils.tasks.list.invalidate()
    },
    onError: () => toast.error("Failed to add task"),
  })

  const moveTask = trpc.tasks.move.useMutation({
    onSuccess: () => {
      toast.success("Task completed")
      utils.tasks.list.invalidate()
    },
  })

  const handleAdd = () => {
    if (!title.trim()) return
    const inbox = columns.find((c) => c.title.toLowerCase() === "inbox") ?? columns[0]
    if (!inbox) {
      toast.error("No columns found")
      return
    }
    const colTasks = tasks.filter((t) => t.columnId === inbox.id)
    const pos = colTasks.length > 0 ? Math.max(...colTasks.map((t) => t.position)) + 1 : 0
    createTask.mutate({ title: title.trim(), columnId: inbox.id, position: pos })
  }

  const handleComplete = (e: React.MouseEvent, id: string) => {
    e.stopPropagation()
    const task = tasks.find((t) => t.id === id)
    if (!task) return
    const doneColumn = columns.find((c) =>
      ["done", "completed", "finished"].includes(c.title.toLowerCase())
    ) ?? columns[columns.length - 1]
    if (doneColumn && doneColumn.id !== task.columnId) {
      const doneTasks = tasks.filter((t) => t.columnId === doneColumn.id)
      const pos = doneTasks.length > 0 ? Math.max(...doneTasks.map((t) => t.position)) + 1 : 0
      moveTask.mutate({ id, columnId: doneColumn.id, position: pos })
    }
  }

  const incompleteTasks = tasks.filter((t) => {
    const col = columns.find((c) => c.id === t.columnId)
    const colName = col?.title.toLowerCase() ?? ""
    return !["done", "completed", "finished"].includes(colName)
  }).slice(0, 10)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          className={cn(
            "flex items-center gap-2 px-3 py-2 rounded-xl transition-all",
            open ? "bg-accent text-foreground" : "text-muted-foreground hover:text-foreground hover:bg-accent"
          )}
          title="Tasks"
        >
          <ListTodo className="h-5 w-5" />
          {incompleteTasks.length > 0 && (
            <span className="text-[10px] font-bold bg-primary text-primary-foreground px-1.5 py-0.5 rounded-full">
              {incompleteTasks.length}
            </span>
          )}
        </motion.button>
      </PopoverTrigger>
      <PopoverContent 
        side="top" 
        align="start" 
        sideOffset={12}
        className="w-80 p-0 bg-background/80 backdrop-blur-2xl border-border shadow-2xl rounded-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border">
          <span className="text-sm font-medium text-foreground/80">Active Tasks</span>
          <span className="text-[10px] text-muted-foreground uppercase tracking-widest">Click to focus</span>
        </div>

        {/* Task list */}
        <div className="max-h-64 overflow-y-auto px-2 py-2 space-y-1">
          {incompleteTasks.length === 0 && (
            <p className="text-xs text-muted-foreground text-center py-8">No active tasks</p>
          )}
          {incompleteTasks.map((task) => {
            const isActive = task.id === linkedTaskId
            return (
              <div
                key={task.id}
                onClick={() => {
                  onSelectTask?.(isActive ? null : task.id)
                  setOpen(false)
                }}
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left text-sm transition-all cursor-pointer group",
                  isActive ? "bg-primary/10 text-primary" : "text-foreground/70 hover:bg-accent"
                )}
              >
                <button
                  onClick={(e) => handleComplete(e, task.id)}
                  className="shrink-0 text-muted-foreground/40 hover:text-primary transition-colors"
                >
                  <Circle className="h-4 w-4" />
                </button>
                <span className="truncate flex-1">{task.title}</span>
                {isActive && <div className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />}
              </div>
            )
          })}
        </div>

        {/* Add task input */}
        <div className="flex items-center gap-2 px-3 py-3 border-t border-border bg-muted/50">
          <Plus className="h-4 w-4 text-muted-foreground shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleAdd()
              if (e.key === "Escape") setOpen(false)
            }}
            placeholder="Quick add..."
            className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
        </div>
      </PopoverContent>
    </Popover>
  )
}

