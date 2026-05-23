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
  workSessionCount: number
  goalMet: boolean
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

export function DayCell({ date, isCurrentMonth, isToday, tasks, workSessionCount, goalMet, selected, onClick }: DayCellProps) {
  const day = date.getDate()
  const visibleTasks = tasks.slice(0, 3)
  const overflow = tasks.length - visibleTasks.length
  const hasSessions = workSessionCount > 0

  return (
    <button
      onClick={onClick}
      className={cn(
        "flex flex-col items-start p-1 sm:p-2 h-20 sm:h-24 md:h-28 rounded-xl border transition-all text-left w-full",
        !isCurrentMonth && "opacity-30",
        isToday && "border-primary bg-primary/5",
        selected && "ring-2 ring-primary",
        !isToday && !selected && "border-border hover:border-primary/40",
        goalMet && "bg-green-500/5",
      )}
    >
      <div className="flex items-center gap-1 sm:gap-1.5 mb-0.5 sm:mb-1">
        <span className={cn(
          "text-xs sm:text-sm font-medium",
          isToday ? "text-primary" : "text-foreground",
        )}>
          {day}
        </span>
        {hasSessions && (
          <span className={cn(
            "text-[8px] sm:text-[9px] font-semibold px-1 sm:px-1.5 py-0.5 rounded-full",
            goalMet
              ? "bg-green-500/20 text-green-500"
              : "bg-primary/10 text-primary"
          )}>
            {workSessionCount}
          </span>
        )}
      </div>

      <div className="flex-1 w-full space-y-0.5 overflow-hidden hidden sm:block">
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

      <div className="flex-1 w-full flex flex-wrap gap-0.5 overflow-hidden sm:hidden">
        {tasks.slice(0, 4).map(task => (
          <span key={task.id} className={cn("w-1.5 h-1.5 rounded-full", getColumnColor(task.columnId))} />
        ))}
      </div>

      {overflow > 0 && (
        <span className="text-[9px] sm:text-[10px] text-muted-foreground font-medium">+{overflow}</span>
      )}

      {goalMet && !overflow && (
        <span className="text-[8px] sm:text-[9px] text-green-500 font-medium">Goal met</span>
      )}
    </button>
  )
}
