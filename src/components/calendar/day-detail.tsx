"use client"

import { format } from "date-fns"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { CalendarTask } from "./month-grid"
import { cn } from "@/lib/utils"
import { Timer, CheckCircle2 } from "lucide-react"

interface DayDetailProps {
  date: Date | null
  tasks: CalendarTask[]
  open: boolean
  onClose: () => void
  onTaskClick?: (taskId: string) => void
}

const COLUMN_LABELS: Record<string, string> = {
  todo: "To Do",
  "in-progress": "In Progress",
  done: "Done",
}

function getColumnLabel(columnId: string): string {
  const lower = columnId.toLowerCase()
  if (lower.includes("done") || lower.includes("complete")) return COLUMN_LABELS.done
  if (lower.includes("progress") || lower.includes("doing")) return COLUMN_LABELS["in-progress"]
  return COLUMN_LABELS.todo
}

export function DayDetail({ date, tasks, open, onClose, onTaskClick }: DayDetailProps) {
  if (!date) return null

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{format(date, "EEEE, MMMM d, yyyy")}</DialogTitle>
        </DialogHeader>

        {tasks.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4 text-center">
            No tasks scheduled for this day
          </p>
        ) : (
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {tasks.map(task => (
              <button
                key={task.id}
                onClick={() => onTaskClick?.(task.id)}
                className="w-full text-left p-3 rounded-xl border border-border hover:border-primary/40 transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">{task.title}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {getColumnLabel(task.columnId)}
                    </p>
                  </div>
                  {task.pomodorosEstimate && task.pomodorosEstimate > 0 && (
                    <div className="flex items-center gap-1 text-xs text-muted-foreground shrink-0">
                      <Timer className="h-3 w-3" />
                      <span>
                        {task.pomodorosCompleted ?? 0}/{task.pomodorosEstimate}
                      </span>
                      {(task.pomodorosCompleted ?? 0) >= (task.pomodorosEstimate ?? 0) && (
                        <CheckCircle2 className="h-3 w-3 text-green-500" />
                      )}
                    </div>
                  )}
                </div>

                {/* Pomodoro progress bar */}
                {task.pomodorosEstimate && task.pomodorosEstimate > 0 && (
                  <div className="mt-2 h-1 bg-muted rounded-full overflow-hidden">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all",
                        (task.pomodorosCompleted ?? 0) >= (task.pomodorosEstimate ?? 0)
                          ? "bg-green-500"
                          : "bg-primary"
                      )}
                      style={{
                        width: `${Math.min(((task.pomodorosCompleted ?? 0) / task.pomodorosEstimate) * 100, 100)}%`,
                      }}
                    />
                  </div>
                )}
              </button>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
