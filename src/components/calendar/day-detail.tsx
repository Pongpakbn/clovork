"use client"

import { format } from "date-fns"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { CalendarTask } from "./month-grid"
import { cn } from "@/lib/utils"
import { Timer, CheckCircle2, Clock } from "lucide-react"

export interface CalendarSession {
  id: string
  type: "work" | "short_break" | "long_break"
  durationMinutes: number
  startedAt: Date | string | null
  completedAt: Date | string | null
}

interface DayDetailProps {
  date: Date | null
  tasks: CalendarTask[]
  sessions: CalendarSession[]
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

const SESSION_LABELS: Record<string, string> = {
  work: "Focus",
  short_break: "Short Break",
  long_break: "Long Break",
}

export function DayDetail({ date, tasks, sessions, open, onClose, onTaskClick }: DayDetailProps) {
  if (!date) return null

  const workSessions = sessions.filter(s => s.type === "work")
  const totalFocusMinutes = workSessions.reduce((sum, s) => sum + s.durationMinutes, 0)

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{format(date, "EEEE, MMMM d, yyyy")}</DialogTitle>
          <DialogDescription className="sr-only">Activity details for {format(date, "MMMM d")}</DialogDescription>
        </DialogHeader>

        {sessions.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs text-muted-foreground uppercase tracking-widest">
              <Clock className="h-3 w-3" />
              Focus Time: {totalFocusMinutes} min ({workSessions.length} session{workSessions.length !== 1 ? "s" : ""})
            </div>
            <div className="space-y-1.5">
              {sessions.map(session => (
                <div
                  key={session.id}
                  className="flex items-center justify-between p-2 rounded-lg bg-muted/50 text-sm"
                >
                  <div className="flex items-center gap-2">
                    <span className={cn(
                      "w-2 h-2 rounded-full",
                      session.type === "work" ? "bg-primary" : "bg-muted-foreground/50"
                    )} />
                    <span className="text-xs font-medium">{SESSION_LABELS[session.type]}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span>{session.durationMinutes} min</span>
                    {session.startedAt && (
                      <span>{format(new Date(session.startedAt), "HH:mm")}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {(sessions.length > 0 && tasks.length > 0) && (
          <div className="border-t pt-3 mt-2">
            <h4 className="text-xs text-muted-foreground uppercase tracking-widest mb-2">Tasks</h4>
          </div>
        )}

        {tasks.length === 0 && sessions.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4 text-center">
            No activity on this day
          </p>
        ) : tasks.length === 0 ? null : (
          <div className="space-y-2">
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
