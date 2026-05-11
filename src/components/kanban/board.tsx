"use client"

import { useState, useCallback, useEffect, useRef, useMemo } from "react"
import {
  DndContext,
  DragOverlay,
  closestCorners,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core"
import { arrayMove } from "@dnd-kit/sortable"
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

function buildInitialItemsMap(
  columns: { id: string }[],
  tasksByColumn: Record<string, Task[]>
): Record<string, string[]> {
  const result: Record<string, string[]> = {}
  for (const col of columns) {
    result[col.id] = (tasksByColumn[col.id] ?? [])
      .slice()
      .sort((a, b) => a.position - b.position)
      .map(t => t.id)
  }
  return result
}

function findColumnOfTask(
  taskId: UniqueIdentifier,
  itemsMap: Record<string, string[]>
): string | null {
  for (const [colId, ids] of Object.entries(itemsMap)) {
    if (ids.includes(taskId as string)) return colId
  }
  return null
}

export function Board() {
  const utils = trpc.useUtils()

  const ensureDefaults = trpc.columns.upsertDefault.useMutation()
  const { data: columns = [] } = trpc.columns.list.useQuery()
  const { data: tasksData, fetchNextPage, hasNextPage } = trpc.tasks.list.useInfiniteQuery(
    { limit: 200 },
    { getNextPageParam: (lastPage) => lastPage.nextCursor }
  )
  const tasks = useMemo(() => tasksData?.pages.flatMap(p => p.items) ?? [], [tasksData])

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
  const [itemsMap, setItemsMap] = useState<Record<string, string[]> | null>(null)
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

  const tasksByColumn = useMemo<Record<string, Task[]>>(() =>
    columns.reduce<Record<string, Task[]>>((acc, col) => {
      acc[col.id] = tasks.filter(t => t.columnId === col.id)
      return acc
    }, {}),
    [columns, tasks]
  )

  const serverItemsMap = useMemo<Record<string, string[]>>(() =>
    buildInitialItemsMap(columns, tasksByColumn),
    [columns, tasksByColumn]
  )

  const effectiveItemsMap = itemsMap ?? serverItemsMap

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
      setItemsMap(null)
    },
    [tasks]
  )

  const handleDragOver = useCallback(
    (event: DragOverEvent) => {
      const { active, over } = event
      if (!over) return

      const activeId = active.id as string
      const overId = over.id as string

      setItemsMap(prev => {
        const map = prev ?? serverItemsMap

        let activeColumnId = findColumnOfTask(activeId, map)
        let overColumnId = findColumnOfTask(overId, map)

        // over.id could be a column droppable, not a task
        if (!overColumnId) {
          if (columns.some(c => c.id === overId)) {
            overColumnId = overId
          }
        }

        if (!activeColumnId || !overColumnId) return prev
        if (activeColumnId === overColumnId && activeId === overId) return prev

        const updated = { ...map, [activeColumnId]: [...map[activeColumnId]] }

        if (activeColumnId === overColumnId) {
          // Reorder within same column
          const colItems = updated[activeColumnId]
          const oldIdx = colItems.indexOf(activeId)
          const newIdx = colItems.indexOf(overId)
          if (oldIdx === -1 || newIdx === -1) return prev
          updated[activeColumnId] = arrayMove(colItems, oldIdx, newIdx)
        } else {
          // Cross-column move
          updated[overColumnId] = [...map[overColumnId]]
          const sourceItems = updated[activeColumnId]
          const destItems = updated[overColumnId]

          const sourceIdx = sourceItems.indexOf(activeId)
          if (sourceIdx === -1) return prev
          sourceItems.splice(sourceIdx, 1)

          const destIdx = destItems.indexOf(overId)
          if (destIdx !== -1) {
            destItems.splice(destIdx, 0, activeId)
          } else {
            destItems.push(activeId)
          }
        }

        return updated
      })
    },
    [columns, serverItemsMap]
  )

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event
      setActiveTask(null)

      if (!over) {
        setItemsMap(null)
        return
      }

      const activeId = active.id as string
      const task = tasks.find(t => t.id === activeId)
      if (!task) {
        setItemsMap(null)
        return
      }

      const finalMap = itemsMap ?? serverItemsMap

      let targetColumnId: string | null = null
      let newPosition = 0

      for (const [colId, ids] of Object.entries(finalMap)) {
        const idx = ids.indexOf(activeId)
        if (idx !== -1) {
          targetColumnId = colId
          newPosition = idx
          break
        }
      }

      setItemsMap(null)

      if (!targetColumnId) return

      if (targetColumnId !== task.columnId || newPosition !== task.position) {
        moveTask.mutate({
          id: task.id,
          columnId: targetColumnId,
          position: newPosition,
        })
      }
    },
    [tasks, itemsMap, serverItemsMap, moveTask]
  )

  return (
    <>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
      >
        <div className="flex gap-4 p-6 h-full overflow-x-auto justify-center items-start">
          {columns.map((column) => (
            <Column
              key={column.id}
              column={column}
              tasks={tasksByColumn[column.id] ?? []}
              sortedTaskIds={effectiveItemsMap[column.id] ?? []}
              onAddTask={handleAddTask}
            />
          ))}
        </div>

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
