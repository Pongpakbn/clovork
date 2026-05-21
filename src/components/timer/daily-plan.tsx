"use client"

import { useState, useMemo, useCallback, useEffect } from "react"
import { trpc } from "@/lib/trpc"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import {
  Target,
  Plus,
  X,
  GripVertical,
  ArrowRight,
  Sun,
  Sparkles,
  CheckCircle2,
} from "lucide-react"
import { toast } from "sonner"
import { format } from "date-fns"

const PLAN_KEY = "poromodo_daily_plan"
const PLAN_DATE_KEY = "poromodo_daily_plan_date"
const INTENTION_KEY = "poromodo_daily_intention"

interface PlanTask {
  id: string
  taskId?: string
  title: string
  completed: boolean
}

function loadPlan(): { tasks: PlanTask[]; intention: string } {
  if (typeof window === "undefined") return { tasks: [], intention: "" }
  try {
    const today = format(new Date(), "yyyy-MM-dd")
    const planDate = localStorage.getItem(PLAN_DATE_KEY)
    if (planDate !== today) {
      localStorage.removeItem(PLAN_KEY)
      localStorage.removeItem(INTENTION_KEY)
      localStorage.setItem(PLAN_DATE_KEY, today)
      return { tasks: [], intention: "" }
    }
    const tasks = JSON.parse(localStorage.getItem(PLAN_KEY) ?? "[]") as PlanTask[]
    const intention = localStorage.getItem(INTENTION_KEY) ?? ""
    return { tasks, intention }
  } catch {
    return { tasks: [], intention: "" }
  }
}

function savePlan(tasks: PlanTask[], intention: string) {
  if (typeof window === "undefined") return
  localStorage.setItem(PLAN_KEY, JSON.stringify(tasks))
  localStorage.setItem(INTENTION_KEY, intention)
}

export function DailyPlan() {
  const [plan, setPlan] = useState({ tasks: [] as PlanTask[], intention: "" })
  const [adding, setAdding] = useState(false)
  const [newTitle, setNewTitle] = useState("")
  const utils = trpc.useUtils()

  // Load from localStorage after mount to avoid hydration mismatch
  const [hydrated, setHydrated] = useState(false)
  useEffect(() => {
    setPlan(loadPlan())
    setHydrated(true)
  }, [])

  const { data: columns = [] } = trpc.columns.list.useQuery()
  const { data: tasksData } = trpc.tasks.list.useInfiniteQuery(
    { limit: 200 },
    { getNextPageParam: (p) => p.nextCursor }
  )
  const allTasks = useMemo(
    () => tasksData?.pages.flatMap((p) => p.items) ?? [],
    [tasksData]
  )

  const doneColumnIds = useMemo(
    () =>
      new Set(
        columns
          .filter((c) =>
            ["done", "completed", "finished"].includes(c.title.toLowerCase())
          )
          .map((c) => c.id)
      ),
    [columns]
  )

  const incompleteTasks = useMemo(
    () => allTasks.filter((t) => !doneColumnIds.has(t.columnId)),
    [allTasks, doneColumnIds]
  )

  const unplannedTasks = useMemo(() => {
    const plannedIds = new Set(plan.tasks.filter((t) => t.taskId).map((t) => t.taskId))
    return incompleteTasks.filter((t) => !plannedIds.has(t.id)).slice(0, 10)
  }, [incompleteTasks, plan.tasks])

  const createTask = trpc.tasks.create.useMutation({
    onSuccess: () => utils.tasks.list.invalidate(),
    onError: () => toast.error("Failed to add task"),
  })

  const moveTask = trpc.tasks.move.useMutation({
    onSuccess: () => utils.tasks.list.invalidate(),
  })

  const addTaskToPlan = useCallback(
    (taskId: string, title: string) => {
      const updated = [
        ...plan.tasks,
        { id: crypto.randomUUID(), taskId, title, completed: false },
      ]
      setPlan({ ...plan, tasks: updated })
      savePlan(updated, plan.intention)
    },
    [plan]
  )

  const toggleComplete = useCallback(
    (id: string) => {
      const updated = plan.tasks.map((t) =>
        t.id === id ? { ...t, completed: !t.completed } : t
      )
      setPlan({ ...plan, tasks: updated })
      savePlan(updated, plan.intention)

      const task = plan.tasks.find((t) => t.id === id)
      if (task?.taskId && !task.completed) {
        const doneColumn = columns.find((c) =>
          ["done", "completed", "finished"].includes(c.title.toLowerCase())
        )
        if (doneColumn) {
          const doneTasks = allTasks.filter((t) => t.columnId === doneColumn.id)
          const pos =
            doneTasks.length > 0
              ? Math.max(...doneTasks.map((t) => t.position)) + 1
              : 0
          moveTask.mutate({ id: task.taskId, columnId: doneColumn.id, position: pos })
        }
      }
    },
    [plan, columns, allTasks, moveTask]
  )

  const removeFromPlan = useCallback(
    (id: string) => {
      const updated = plan.tasks.filter((t) => t.id !== id)
      setPlan({ ...plan, tasks: updated })
      savePlan(updated, plan.intention)
    },
    [plan]
  )

  const handleQuickAdd = useCallback(() => {
    if (!newTitle.trim()) return
    const inbox =
      columns.find((c) => c.title.toLowerCase() === "inbox") ?? columns[0]
    if (!inbox) return
    const colTasks = allTasks.filter((t) => t.columnId === inbox.id)
    const pos =
      colTasks.length > 0
        ? Math.max(...colTasks.map((t) => t.position)) + 1
        : 0

    createTask.mutate(
      { title: newTitle.trim(), columnId: inbox.id, position: pos },
      {
        onSuccess: (data) => {
          const taskId = data?.[0]?.id
          if (taskId) {
            addTaskToPlan(taskId, newTitle.trim())
          }
        },
      }
    )
    setNewTitle("")
  }, [newTitle, columns, allTasks, createTask, addTaskToPlan])

  const completedCount = plan.tasks.filter((t) => t.completed).length
  const totalCount = plan.tasks.length
  const progress = totalCount > 0 ? (completedCount / totalCount) * 100 : 0

  return (
    <Card>
      <CardContent className="pt-4 space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sun className="h-4 w-4 text-amber-500" />
            <span className="text-sm font-medium">Today's Plan</span>
          </div>
          {totalCount > 0 && (
            <span className="text-xs text-muted-foreground font-mono">
              {completedCount}/{totalCount}
            </span>
          )}
        </div>

        {/* Intention */}
        <div className="relative">
          <Sparkles className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-amber-500/50" />
          <input
            type="text"
            value={plan.intention}
            onChange={(e) => {
              const updated = { ...plan, intention: e.target.value }
              setPlan(updated)
              savePlan(updated.tasks, e.target.value)
            }}
            placeholder="Today I will..."
            className="w-full pl-8 pr-3 py-2 rounded-lg bg-muted/50 border border-border text-sm placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-primary/50"
          />
        </div>

        {/* Progress bar */}
        {totalCount > 0 && (
          <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
            <div
              className="h-full rounded-full bg-green-500 transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
        )}

        {/* Planned tasks */}
        {plan.tasks.length > 0 && (
          <div className="space-y-1">
            {plan.tasks.map((task) => (
              <div
                key={task.id}
                className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-accent/50 transition-all group"
              >
                <button
                  onClick={() => toggleComplete(task.id)}
                  className="shrink-0"
                >
                  {task.completed ? (
                    <CheckCircle2 className="h-4 w-4 text-green-500" />
                  ) : (
                    <div className="h-4 w-4 rounded-full border-2 border-muted-foreground/30 hover:border-primary transition-colors" />
                  )}
                </button>
                <span
                  className={cn(
                    "flex-1 text-sm truncate",
                    task.completed && "line-through text-muted-foreground"
                  )}
                >
                  {task.title}
                </span>
                <button
                  onClick={() => removeFromPlan(task.id)}
                  className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Add from existing tasks */}
        {unplannedTasks.length > 0 && (
          <div className="space-y-1">
            <p className="text-[10px] text-muted-foreground uppercase tracking-widest px-1">
              From your board
            </p>
            <div className="max-h-32 overflow-y-auto space-y-0.5">
              {unplannedTasks.map((task) => (
                <button
                  key={task.id}
                  onClick={() => addTaskToPlan(task.id, task.title)}
                  className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left text-sm hover:bg-accent/50 transition-all"
                >
                  <Plus className="h-3.5 w-3.5 text-muted-foreground/40 shrink-0" />
                  <span className="truncate">{task.title}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Quick add */}
        <div className="flex gap-2">
          <Input
            placeholder="Add a task..."
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleQuickAdd()
            }}
            className="h-8 text-xs"
          />
          <Button
            size="sm"
            className="h-8 text-xs gap-1"
            onClick={handleQuickAdd}
            disabled={createTask.isPending || !newTitle.trim()}
          >
            <Plus className="h-3 w-3" />
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
