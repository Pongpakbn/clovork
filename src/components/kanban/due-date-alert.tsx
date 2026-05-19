"use client"

import { trpc } from "@/lib/trpc"
import { useMemo } from "react"
import { AlertCircle } from "lucide-react"

export function DueDateAlert() {
  const { data: tasksData } = trpc.tasks.list.useInfiniteQuery({ limit: 200 }, { getNextPageParam: (p) => p.nextCursor })
  const tasks = tasksData?.pages.flatMap(p => p.items) ?? []
  const { data: columns = [] } = trpc.columns.list.useQuery()

  const doneColumnIds = useMemo(() =>
    new Set(columns.filter(c => ["done", "completed", "finished"].includes(c.title.toLowerCase())).map(c => c.id)),
    [columns]
  )

  const overdueTasks = useMemo(() => {
    const today = new Date().toISOString().split("T")[0]
    const tomorrow = new Date(Date.now() + 86400000).toISOString().split("T")[0]
    return tasks.filter(t =>
      !doneColumnIds.has(t.columnId) &&
      t.dueDate &&
      t.dueDate <= tomorrow
    )
  }, [tasks, doneColumnIds])

  if (overdueTasks.length === 0) return null

  return (
    <div className="px-6 pt-4">
      <div className="flex items-start gap-3 p-4 rounded-xl bg-orange-500/10 border border-orange-500/20">
        <AlertCircle className="h-5 w-5 text-orange-500 shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-medium text-orange-500">
            {overdueTasks.length} task{overdueTasks.length > 1 ? "s" : ""} due soon or overdue
          </p>
          <div className="mt-1 space-y-0.5">
            {overdueTasks.slice(0, 3).map(t => (
              <p key={t.id} className="text-xs text-muted-foreground truncate">
                {t.title} — due {t.dueDate}
              </p>
            ))}
            {overdueTasks.length > 3 && (
              <p className="text-xs text-muted-foreground">+{overdueTasks.length - 3} more</p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
