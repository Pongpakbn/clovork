"use client"

import { useState, useCallback, useEffect, useRef, useMemo } from "react"
import {
  DndContext,
  DragOverlay,
  rectIntersection,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core"
import { arrayMove, SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable"
import { trpc } from "@/lib/trpc"
import { Column } from "./column"
import { TaskCard } from "./task-card"
import { TaskDialog } from "./task-dialog"

type Task = {
  id: string
  title: string
  description: string | null
  columnId: string
  position: number
  pomodorosEstimate: number | null
  pomodorosCompleted: number | null
  dueDate: string | null
  recurrence: string | null
  userId: string
  createdAt: string
  updatedAt: string
}

export function Board() {
  const utils = trpc.useUtils()

  // Ensure default columns exist on mount
  const ensureDefaults = trpc.columns.upsertDefault.useMutation()
  const { data: columns = [] } = trpc.columns.list.useQuery()
  const { data: tasksData, fetchNextPage, hasNextPage } = trpc.tasks.list.useInfiniteQuery(
    { limit: 200 },
    { getNextPageParam: (lastPage) => lastPage.nextCursor }
  )
  const tasks = useMemo(() => tasksData?.pages.flatMap(p => p.items) ?? [], [tasksData])

  // Load more when hasNextPage changes (not tasks.length to avoid cascading refetches)
  useEffect(() => {
    if (hasNextPage) fetchNextPage()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasNextPage])

  const createTask = trpc.tasks.create.useMutation({
    onSuccess: () => utils.tasks.list.invalidate(),
  })
  const updateTask = trpc.tasks.update.useMutation({
    onSuccess: () => utils.tasks.list.invalidate(),
  })
  const deleteTask = trpc.tasks.delete.useMutation({
    onSuccess: () => utils.tasks.list.invalidate(),
  })
  const moveTask = trpc.tasks.move.useMutation({
    onSuccess: () => utils.tasks.list.invalidate(),
  })
  const setTaskTags = trpc.tags.setForTask.useMutation()

  const [activeTask, setActiveTask] = useState<Task | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const dialogColumnIdRef = useRef("")
  const [editingTask, setEditingTask] = useState<Task | null>(null)

  useEffect(() => {
    ensureDefaults.mutate(undefined, {
      onSuccess: () => utils.columns.list.invalidate(),
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 },
    })
  )

  // rectIntersection checks if the draggable overlaps any droppable by bounding rect
  // This works for both columns (with or without tasks) and individual tasks

  const handleAddTask = useCallback((columnId: string) => {
    setEditingTask(null)
    dialogColumnIdRef.current = columnId
    setDialogOpen(true)
  }, [])

  const handleEditTask = useCallback((task: Task) => {
    setEditingTask(task)
    dialogColumnIdRef.current = task.columnId
    setDialogOpen(true)
  }, [])

  const handleCreateTask = useCallback(
    async (values: { title: string; description?: string; pomodorosEstimate: number; recurrence?: string; tagIds?: string[] }) => {
      const columnId = dialogColumnIdRef.current
      const columnTasks = tasks.filter(t => t.columnId === columnId)
      const maxPosition = columnTasks.length > 0
        ? Math.max(...columnTasks.map(t => t.position))
        : 0

      const result = await createTask.mutateAsync({
        title: values.title,
        description: values.description,
        columnId,
        position: maxPosition + 1,
        pomodorosEstimate: values.pomodorosEstimate,
        recurrence: (values.recurrence as "none" | "daily" | "weekly") ?? "none",
      })

      if (result[0] && values.tagIds?.length) {
        await setTaskTags.mutateAsync({ taskId: result[0].id, tagIds: values.tagIds })
      }
    },
    [createTask, setTaskTags, tasks]
  )

  const handleUpdateTask = useCallback(
    async (values: { title: string; description?: string; pomodorosEstimate: number; dueDate?: string | null; recurrence?: string; tagIds?: string[] }) => {
      if (!editingTask) return
      await updateTask.mutateAsync({
        id: editingTask.id,
        title: values.title,
        description: values.description,
        pomodorosEstimate: values.pomodorosEstimate,
        dueDate: values.dueDate || null,
        recurrence: (values.recurrence as "none" | "daily" | "weekly") ?? undefined,
      })
      if (values.tagIds) {
        await setTaskTags.mutateAsync({ taskId: editingTask.id, tagIds: values.tagIds })
      }
    },
    [updateTask, setTaskTags, editingTask]
  )

  const handleDeleteTask = useCallback(async () => {
    if (!editingTask) return
    await deleteTask.mutateAsync({ id: editingTask.id })
    setDialogOpen(false)
    setEditingTask(null)
  }, [deleteTask, editingTask])

  const handleDragStart = useCallback(
    (event: DragStartEvent) => {
      const task = tasks.find(t => t.id === event.active.id)
      setActiveTask(task ?? null)
    },
    [tasks]
  )

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event
      setActiveTask(null)

      const activeTask = tasks.find(t => t.id === active.id)
      if (!activeTask) return

      // Find target column - either from over.id (column) or from task's columnId
      let targetColumnId: string | null = null
      let overTaskId: UniqueIdentifier | null = null

      if (over) {
        const match = columns.find((c) => c.id === over.id)
        if (match) {
          targetColumnId = match.id
        } else {
          const task = tasks.find(t => t.id === over.id)
          if (task) {
            targetColumnId = task.columnId
            overTaskId = over.id
          }
        }
      }

      // Final fallback: use pointer position to find column
      if (!targetColumnId) {
        const pointerCoords = (event as typeof event & { activatorEvent?: PointerEvent }).activatorEvent
          ? (event as typeof event & { pointerCoordinates?: { x: number; y: number } }).pointerCoordinates
          : undefined
        if (pointerCoords) {
          const el = document.elementFromPoint(pointerCoords.x, pointerCoords.y)
          targetColumnId = el?.closest("[data-column-id]")?.getAttribute("data-column-id") ?? null
        }
      }

      if (!targetColumnId) return

      const overTask = overTaskId ? tasks.find(t => t.id === overTaskId) : tasks.find(t => t.id === over?.id)
      const isSameColumn = targetColumnId === activeTask.columnId

      const newColumnId = targetColumnId
      let newPosition = activeTask.position

      if (!isSameColumn) {
        // Moving to different column → put at end
        const columnTasks = tasks.filter(t => t.columnId === newColumnId && t.id !== activeTask.id)
        newPosition = columnTasks.length > 0 ? Math.max(...columnTasks.map(t => t.position)) + 1 : 0
      } else if (overTask) {
        // Same column, dropped on another task → reorder
        const columnTasks = tasks
          .filter((t: Task) => t.columnId === newColumnId)
          .sort((a: Task, b: Task) => a.position - b.position)

        const oldIndex = columnTasks.findIndex((t: Task) => t.id === activeTask.id)
        const newIndex = columnTasks.findIndex((t: Task) => t.id === overTask.id)

        if (oldIndex !== -1 && newIndex !== -1) {
          const reordered = arrayMove(columnTasks, oldIndex, newIndex)
          newPosition = reordered.findIndex((t: Task) => t.id === activeTask.id)
        } else {
          newPosition = overTask.position
        }
      }

      if (newColumnId !== activeTask.columnId || Math.abs(newPosition - activeTask.position) > 0.01) {
        moveTask.mutate({
          id: activeTask.id,
          columnId: newColumnId,
          position: newPosition,
        })
      }
    },
    [tasks, columns, moveTask]
  )

  const tasksByColumn = useMemo<Record<string, Task[]>>(() =>
    columns.reduce<Record<string, Task[]>>((acc: Record<string, Task[]>, col) => {
      acc[col.id] = tasks.filter(t => t.columnId === col.id)
      return acc
    }, {}),
    [columns, tasks]
  )

  return (
    <>
      <DndContext
        sensors={sensors}
        collisionDetection={rectIntersection}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <SortableContext
          items={tasks.map((t: Task) => t.id)}
          strategy={verticalListSortingStrategy}
        >
          <div className="flex gap-4 p-6 h-full overflow-x-auto justify-center items-start">
            {columns.map((column) => (
              <Column
                key={column.id}
                column={column}
                tasks={tasksByColumn[column.id] ?? []}
                onAddTask={handleAddTask}
              />
            ))}
          </div>
        </SortableContext>

        <DragOverlay>
          {activeTask ? (
            <TaskCard task={activeTask} isOverlay />
          ) : null}
        </DragOverlay>
      </DndContext>

      <TaskDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onSubmit={editingTask ? handleUpdateTask : handleCreateTask}
        initialValues={
          editingTask
            ? {
                title: editingTask.title,
                description: editingTask.description ?? undefined,
                pomodorosEstimate: editingTask.pomodorosEstimate ?? 1,
                dueDate: editingTask.dueDate ?? undefined,
                recurrence: (editingTask.recurrence ?? "none") as "none" | "daily" | "weekly",
              }
            : undefined
        }
        mode={editingTask ? "edit" : "create"}
        onDelete={editingTask ? handleDeleteTask : undefined}
        taskId={editingTask?.id}
      />
    </>
  )
}
