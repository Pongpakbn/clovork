"use client"

import { useSortable } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { cn } from "@/lib/utils"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { GripVertical, Clock, Repeat } from "lucide-react"

interface TaskCardProps {
  task: {
    id: string
    title: string
    description: string | null
    pomodorosEstimate: number | null
    pomodorosCompleted: number | null
    dueDate: string | null
    recurrence?: string | null
  }
  isOverlay?: boolean
}

function getDueDateColor(dueDate: string | null) {
  if (!dueDate) return null
  const due = new Date(dueDate)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  due.setHours(0, 0, 0, 0)
  const diffDays = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
  if (diffDays < 0) return "bg-red-500" // Overdue
  if (diffDays <= 1) return "bg-orange-500" // Due today or tomorrow
  if (diffDays <= 3) return "bg-yellow-500" // Due in 2-3 days
  return "bg-green-500" // Due in >3 days
}

function formatDueDate(dueDate: string) {
  const due = new Date(dueDate)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  due.setHours(0, 0, 0, 0)
  const diffDays = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
  if (diffDays < 0) return `${Math.abs(diffDays)}d overdue`
  if (diffDays === 0) return "Today"
  if (diffDays === 1) return "Tomorrow"
  return `${diffDays}d`
}

export function TaskCard({ task, isOverlay }: TaskCardProps) {
  const {
    setNodeRef,
    attributes,
    listeners,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  const dueDateColor = getDueDateColor(task.dueDate)

  return (
    <Card
      ref={setNodeRef}
      style={style}
      className={cn(
        "p-3 cursor-grab active:cursor-grabbing bg-card text-card-foreground group",
        isDragging && "opacity-50 ring-2 ring-primary",
        isOverlay && "shadow-lg rotate-2"
      )}
      {...attributes}
      {...listeners}
    >
      <div className="flex items-start gap-2">
        <GripVertical className="h-4 w-4 mt-0.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium leading-snug">{task.title}</p>
          {task.description && (
            <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
              {task.description}
            </p>
          )}
          {(task.pomodorosEstimate ?? 0) > 0 && (
            <div className="flex items-center gap-1 mt-2">
              <Clock className="h-3 w-3 text-muted-foreground" />
              <Badge variant="secondary" className="text-xs px-1.5 py-0">
                {task.pomodorosCompleted ?? 0}/{task.pomodorosEstimate}
              </Badge>
              {task.recurrence && task.recurrence !== "none" && (
                <Badge variant="outline" className="text-xs px-1.5 py-0 gap-0.5">
                  <Repeat className="h-2.5 w-2.5" />
                  {task.recurrence === "daily" ? "Daily" : "Weekly"}
                </Badge>
              )}
            </div>
          )}
          {task.dueDate && (
            <div className="flex items-center gap-1 mt-1">
              {dueDateColor && (
                <div className={cn("h-2 w-2 rounded-full", dueDateColor)} />
              )}
              <span className={cn(
                "text-xs",
                dueDateColor?.includes("red") && "text-red-500",
                dueDateColor?.includes("orange") && "text-orange-500",
                dueDateColor?.includes("yellow") && "text-yellow-600",
                dueDateColor?.includes("green") && "text-green-600",
              )}>
                {formatDueDate(task.dueDate)}
              </span>
            </div>
          )}
        </div>
      </div>
    </Card>
  )
}
