"use client"

import { useState, useRef, useEffect, useMemo } from "react"
import { ListTodo, Plus, X, ChevronDown } from "lucide-react"
import { trpc } from "@/lib/trpc"
import { toast } from "sonner"

export function TaskPanel() {
  const [expanded, setExpanded] = useState(false)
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

  const createTask = trpc.tasks.create.useMutation({
    onSuccess: () => {
      setTitle("")
      toast.success("Task added")
    },
    onError: () => toast.error("Failed to add task"),
  })

  const moveTask = trpc.tasks.move.useMutation({
    onSuccess: () => toast.success("Task completed"),
  })

  // Auto-focus input when expanded
  useEffect(() => {
    if (expanded) {
      setTimeout(() => inputRef.current?.focus(), 100)
    }
  }, [expanded])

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

  const handleComplete = (id: string) => {
    const task = tasks.find((t) => t.id === id)
    if (!task) return
    // Move to last column ("Done" or equivalent)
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
  }).slice(0, 8)

  return (
    <div className="fixed bottom-6 left-6 z-40 max-w-xs">
      {expanded ? (
        <div className="bg-card/80 backdrop-blur-xl border border-border rounded-2xl shadow-2xl overflow-hidden animate-in slide-in-from-bottom-4 fade-in duration-200">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <span className="text-sm font-medium text-foreground/80">Tasks</span>
            <button
              onClick={() => setExpanded(false)}
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              <ChevronDown className="h-4 w-4" />
            </button>
          </div>

          {/* Task list */}
          <div className="max-h-64 overflow-y-auto px-2 py-2 space-y-1">
            {incompleteTasks.length === 0 && (
              <p className="text-xs text-muted-foreground text-center py-4">No tasks yet</p>
            )}
            {incompleteTasks.map((task) => (
              <button
                key={task.id}
                onClick={() => handleComplete(task.id)}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-sm text-foreground/70 hover:bg-accent transition-colors group"
              >
                <span className="h-4 w-4 rounded-full border border-muted-foreground/30 group-hover:border-primary transition-colors shrink-0" />
                <span className="truncate">{task.title}</span>
              </button>
            ))}
          </div>

          {/* Add task input */}
          <div className="flex items-center gap-2 px-3 py-3 border-t border-border">
            <Plus className="h-4 w-4 text-muted-foreground shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleAdd()
                if (e.key === "Escape") { setExpanded(false); setTitle("") }
              }}
              placeholder="Add a task..."
              className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
          </div>
        </div>
      ) : (
        <button
          onClick={() => setExpanded(true)}
          className="flex items-center gap-2 px-3 py-2.5 rounded-2xl bg-card/60 backdrop-blur-xl border border-border text-muted-foreground hover:text-foreground hover:bg-card/80 transition-all shadow-lg"
        >
          <ListTodo className="h-4 w-4" />
          <span className="text-sm">Tasks</span>
          {incompleteTasks.length > 0 && (
            <span className="text-xs bg-accent px-1.5 py-0.5 rounded-full">
              {incompleteTasks.length}
            </span>
          )}
        </button>
      )}
    </div>
  )
}
