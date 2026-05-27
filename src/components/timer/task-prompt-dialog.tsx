"use client"

import { useState, useMemo, useRef, useCallback } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { trpc } from "@/lib/trpc"
import { toast } from "sonner"
import { Plus, Circle, Zap } from "lucide-react"
import { cn } from "@/lib/utils"

interface TaskPromptDialogProps {
  open: boolean
  onClose: () => void
  onSelectTask: (taskId: string, tagId?: string | null) => void
  onStartWithout: (tagId?: string | null) => void
}

export function TaskPromptDialog({ open, onClose, onSelectTask, onStartWithout }: TaskPromptDialogProps) {
  const [search, setSearch] = useState("")
  const [quickTitle, setQuickTitle] = useState("")
  const [selectedTagId, setSelectedTagId] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const { data: columns = [] } = trpc.columns.list.useQuery()
  const { data: tasksData } = trpc.tasks.list.useInfiniteQuery({ limit: 200 }, { getNextPageParam: (p) => p.nextCursor })
  const tasks = useMemo(() => tasksData?.pages.flatMap(p => p.items) ?? [], [tasksData])
  const { data: tagsData } = trpc.tags.list.useQuery()
  const tags = useMemo(() => tagsData?.items ?? [], [tagsData])
  const utils = trpc.useUtils()

  const createTask = trpc.tasks.create.useMutation({
    onSuccess: (data) => {
      setQuickTitle("")
      utils.tasks.list.invalidate()
      if (data?.[0]?.id) {
        onSelectTask(data[0].id, selectedTagId)
      }
    },
    onError: () => toast.error("Failed to add task"),
  })

  const doneColumnIds = useMemo(() =>
    new Set(columns.filter(c => ["done", "completed", "finished"].includes(c.title.toLowerCase())).map(c => c.id)),
    [columns]
  )

  const incompleteTasks = useMemo(() =>
    tasks
      .filter(t => !doneColumnIds.has(t.columnId))
      .filter(t => t.title.toLowerCase().includes(search.toLowerCase()))
      .slice(0, 8),
    [tasks, doneColumnIds, search]
  )

  const handleSelectTask = useCallback(async (taskId: string) => {
    let tagToUse = selectedTagId
    if (!tagToUse) {
      try {
        const taskTags = await utils.tags.getForTask.fetch({ taskId })
        if (taskTags.length > 0) {
          tagToUse = taskTags[0].id
          setSelectedTagId(tagToUse)
        }
      } catch {}
    }
    onSelectTask(taskId, tagToUse)
  }, [selectedTagId, onSelectTask, utils])

  const handleQuickAdd = () => {
    if (!quickTitle.trim()) return
    const inbox = columns.find(c => c.title.toLowerCase() === "inbox") ?? columns[0]
    if (!inbox) return
    const colTasks = tasks.filter(t => t.columnId === inbox.id)
    const pos = colTasks.length > 0 ? Math.max(...colTasks.map(t => t.position)) + 1 : 0
    createTask.mutate({ title: quickTitle.trim(), columnId: inbox.id, position: pos })
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-sm bg-background/95 backdrop-blur-2xl border-border">
        <DialogHeader>
          <DialogTitle className="text-center">What are you working on?</DialogTitle>
          <DialogDescription className="sr-only">Select or create a task for this session</DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {/* Search */}
          <Input
            placeholder="Search tasks..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="h-9 text-sm"
          />

          {/* Task list */}
          <div className="max-h-52 overflow-y-auto space-y-1">
            {incompleteTasks.length === 0 && (
              <p className="text-xs text-muted-foreground text-center py-6">
                {search ? "No matching tasks" : "No tasks yet. Add one below!"}
              </p>
            )}
            {incompleteTasks.map(task => {
              const colTitle = columns.find(c => c.id === task.columnId)?.title ?? ""
              return (
                <button
                  key={task.id}
                  onClick={() => handleSelectTask(task.id)}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left text-sm transition-all hover:bg-accent group"
                >
                  <Circle className="h-4 w-4 text-muted-foreground/40 shrink-0" />
                  <span className="truncate flex-1">{task.title}</span>
                  <Badge variant="secondary" className="text-[10px] shrink-0">
                    {task.pomodorosCompleted ?? 0}/{task.pomodorosEstimate ?? 1}
                  </Badge>
                  <span className="text-[10px] text-muted-foreground shrink-0">{colTitle}</span>
                </button>
              )
            })}
          </div>

          {/* Quick add */}
          <div className="flex gap-2">
            <Input
              ref={inputRef}
              placeholder="Quick add task..."
              value={quickTitle}
              onChange={e => setQuickTitle(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter") handleQuickAdd() }}
              className="h-9 text-sm"
            />
            <Button size="sm" className="h-9 gap-1" onClick={handleQuickAdd} disabled={createTask.isPending || !quickTitle.trim()}>
              <Plus className="h-3.5 w-3.5" />
              Add
            </Button>
          </div>

          {/* Tag selection */}
          {tags.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[10px] text-muted-foreground uppercase tracking-widest">Tag</p>
              <div className="flex flex-wrap gap-1.5">
                {tags.map(tag => (
                  <button
                    key={tag.id}
                    onClick={() => setSelectedTagId(selectedTagId === tag.id ? null : tag.id)}
                    className={cn(
                      "inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs transition-all border",
                      selectedTagId === tag.id
                        ? "border-primary bg-primary/10"
                        : "border-border hover:border-primary/50"
                    )}
                  >
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: tag.color }} />
                    {tag.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Start without task */}
          <Button
            variant="ghost"
            className="w-full text-muted-foreground gap-2"
            onClick={() => onStartWithout(selectedTagId)}
          >
            <Zap className="h-3.5 w-3.5" />
            Start without a task
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
