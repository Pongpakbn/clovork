"use client"

import { cn } from "@/lib/utils"

interface CalendarTask {
  id: string
  title: string
  columnId: string
  pomodorosEstimate: number | null
  pomodorosCompleted: number | null
}

interface DayCellProps {
  date: Date
  isCurrentMonth: boolean
  isToday: boolean
  tasks: CalendarTask[]
  selected: boolean
  onClick: () => void
}

const COLUMN_COLORS: Record<string, string> = {
  todo: "bg-blue-400",
  "in-progress": "bg-amber-400",
  done: "bg-green-400",
}

function getColumnColor(columnId: string): string {
  const lower = columnId.toLowerCase()
  if (lower.includes("done") || lower.includes("complete")) return COLUMN_COLORS.done
  if (lower.includes("progress") || lower.includes("doing")) return COLUMN_COLORS["in-progress"]
  return COLUMN_COLORS.todo
}

export function DayCell({ date, isCurrentMonth, isToday, tasks, selected, onClick }: DayCellProps) {
  const day = date.getDate()
  const visibleTasks = tasks.slice(0, 3)
  const overflow = tasks.length - visibleTasks.length

  return (
    <button
      onClick={onClick}
      className={cn(
        "flex flex-col items-start p-2 h-24 md:h-28 rounded-xl border transition-all text-left w-full",
        !isCurrentMonth && "opacity-30",
        isToday && "border-primary bg-primary/5",
        selected && "ring-2 ring-primary",
        !isToday && !selected && "border-border hover:border-primary/40",
      )}
    >
      <span className={cn(
        "text-sm font-medium mb-1",
        isToday ? "text-primary" : "text-foreground",
      )}>
        {day}
      </span>

      <div className="flex-1 w-full space-y-0.5 overflow-hidden">
        {visibleTasks.map(task => (
          <div
            key={task.id}
            className="flex items-center gap-1 text-[10px] leading-tight truncate"
          >
            <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", getColumnColor(task.columnId))} />
            <span className="truncate text-muted-foreground">{task.title}</span>
          </div>
        ))}
      </div>

      {overflow > 0 && (
        <span className="text-[10px] text-muted-foreground font-medium">+{overflow} more</span>
      )}
    </button>
  )
}
