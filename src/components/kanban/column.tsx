"use client"

import { useDroppable } from "@dnd-kit/core"
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable"
import { cn } from "@/lib/utils"
import { TaskCard } from "./task-card"

interface Column {
  id: string
  title: string
  color: string | null
}

interface Task {
  id: string
  title: string
  description: string | null
  columnId: string
  position: number
  pomodorosEstimate: number | null
  pomodorosCompleted: number | null
  dueDate: string | null
}

interface ColumnProps {
  column: Column
  tasks: Task[]
  sortedTaskIds: string[]
  onAddTask: (columnId: string) => void
}

export function Column({ column, tasks, sortedTaskIds, onAddTask }: ColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id: column.id })

  return (
    <div className="flex flex-col w-72 shrink-0">
      <div
        className="flex items-center gap-2 px-3 py-2 mb-2 rounded-lg font-semibold text-sm"
        style={{ backgroundColor: column.color ? `${column.color}20` : undefined }}
      >
        <div
          className="h-2.5 w-2.5 rounded-full shrink-0"
          style={{ backgroundColor: column.color ?? "#6b7280" }}
        />
        <span className="truncate">{column.title}</span>
        <span className="ml-auto text-xs text-muted-foreground font-normal">
          {tasks.length}
        </span>
      </div>

      <div
        ref={setNodeRef}
        data-column-id={column.id}
        className={cn(
          "flex-1 p-2 rounded-lg transition-colors min-h-50",
          isOver ? "bg-primary/5 ring-1 ring-primary/20" : "bg-muted/40"
        )}
      >
        <SortableContext items={sortedTaskIds} strategy={verticalListSortingStrategy}>
          <div className="flex flex-col gap-2">
            {sortedTaskIds.map(taskId => {
              const task = tasks.find(t => t.id === taskId)
              if (!task) return null
              return <TaskCard key={task.id} task={task} />
            })}
          </div>
        </SortableContext>

        <button
          onClick={() => onAddTask(column.id)}
          className="w-full mt-2 py-2 text-xs text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg transition-colors"
        >
          + Add task
        </button>
      </div>
    </div>
  )
}
