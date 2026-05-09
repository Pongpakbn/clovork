"use client"

import { useMemo } from "react"
import { cn } from "@/lib/utils"
import { trpc } from "@/lib/trpc"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"

interface TaskSelectorProps {
  value: string | null
  onChange: (taskId: string | null) => void
  disabled?: boolean
}

export function TaskSelector({ value, onChange, disabled }: TaskSelectorProps) {
  const { data: tasksData } = trpc.tasks.list.useInfiniteQuery({ limit: 200 }, { getNextPageParam: (p) => p.nextCursor })
  const tasks = tasksData?.pages.flatMap(p => p.items) ?? []
  const { data: columns = [] } = trpc.columns.list.useQuery()

  const doneColumnIds = useMemo(() =>
    new Set(columns.filter(c => c.title.toLowerCase() === "done").map(c => c.id)),
    [columns]
  )

  const incompleteTasks = useMemo(() =>
    tasks.filter(
      (t) => !doneColumnIds.has(t.columnId) && (t.pomodorosCompleted ?? 0) < (t.pomodorosEstimate ?? 1)
    ),
    [tasks, doneColumnIds]
  )

  const getColumnTitle = (columnId: string) => columns.find(c => c.id === columnId)?.title ?? columnId

  return (
    <div className="w-full max-w-sm">
      <Select
        value={value ?? "none"}
        onValueChange={v => onChange(v === "none" ? null : v)}
        disabled={disabled}
      >
        <SelectTrigger className="w-full">
          <SelectValue placeholder="Link to a task (optional)" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="none">
            <span className="text-muted-foreground">No task linked</span>
          </SelectItem>
          {incompleteTasks.length === 0 && (
            <div className="px-2 py-4 text-center text-sm text-muted-foreground">
              No tasks available. Add tasks in the Board.
            </div>
          )}
          {incompleteTasks.map(task => (
            <SelectItem key={task.id} value={task.id}>
              <div className="flex items-center gap-2">
                <span className="truncate max-w-37">{task.title}</span>
                <Badge variant="secondary" className="text-xs shrink-0">
                  {task.pomodorosCompleted ?? 0}/{task.pomodorosEstimate ?? 1}
                </Badge>
                <span className="text-xs text-muted-foreground shrink-0">
                  {getColumnTitle(task.columnId)}
                </span>
              </div>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
