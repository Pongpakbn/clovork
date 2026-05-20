"use client"

import { useState, useMemo } from "react"
import { format, startOfMonth, endOfMonth } from "date-fns"
import { trpc } from "@/lib/trpc"
import { MonthGrid, type CalendarTask } from "@/components/calendar/month-grid"
import { DayDetail } from "@/components/calendar/day-detail"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { ChevronLeft, ChevronRight, CalendarDays, Target } from "lucide-react"
import { EmptyState } from "@/components/ui/empty-state"

export default function CalendarPage() {
  const [monthOffset, setMonthOffset] = useState(0)
  const [selectedDate, setSelectedDate] = useState<Date | null>(null)

  const now = new Date()
  const displayMonth = new Date(now.getFullYear(), now.getMonth() + monthOffset)
  const monthStart = startOfMonth(displayMonth)
  const monthEnd = endOfMonth(displayMonth)

  const { data: rangeTasks = [] } = trpc.tasks.getByDateRange.useQuery({
    startDate: format(monthStart, "yyyy-MM-dd"),
    endDate: format(monthEnd, "yyyy-MM-dd"),
  })

  const tasks: CalendarTask[] = useMemo(() =>
    rangeTasks.map(t => ({
      id: t.id,
      title: t.title,
      columnId: t.columnId,
      dueDate: t.dueDate,
      pomodorosEstimate: t.pomodorosEstimate,
      pomodorosCompleted: t.pomodorosCompleted,
    })),
    [rangeTasks]
  )

  const selectedDateTasks = useMemo(() => {
    if (!selectedDate) return []
    const key = format(selectedDate, "yyyy-MM-dd")
    return tasks.filter(t => t.dueDate === key)
  }, [selectedDate, tasks])

  const totalEstimated = tasks.reduce((sum, t) => sum + (t.pomodorosEstimate ?? 0), 0)
  const totalCompleted = tasks.reduce((sum, t) => sum + (t.pomodorosCompleted ?? 0), 0)

  return (
    <div className="space-y-4">
      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-3">
        <Card>
          <CardContent className="pt-3">
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <CalendarDays className="h-3.5 w-3.5" />
              <span className="text-xs">Tasks</span>
            </div>
            <p className="text-xl font-bold">{tasks.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-3">
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <Target className="h-3.5 w-3.5 text-blue-500" />
              <span className="text-xs">Estimated</span>
            </div>
            <p className="text-xl font-bold">{totalEstimated}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-3">
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <Target className="h-3.5 w-3.5 text-green-500" />
              <span className="text-xs">Done</span>
            </div>
            <p className="text-xl font-bold">{totalCompleted}<span className="text-sm text-muted-foreground font-normal">/{totalEstimated}</span></p>
          </CardContent>
        </Card>
      </div>

      {/* Month navigation */}
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="sm" onClick={() => { setMonthOffset(o => o - 1); setSelectedDate(null) }}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold">{format(displayMonth, "MMMM yyyy")}</span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => { setMonthOffset(0); setSelectedDate(null) }}
            disabled={monthOffset === 0}
            className="text-xs h-7"
          >
            Today
          </Button>
        </div>
        <Button variant="ghost" size="sm" onClick={() => { setMonthOffset(o => o + 1); setSelectedDate(null) }}>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      <Card>
        <CardContent className="p-4">
          {tasks.length === 0 && (
            <EmptyState
              icon={<CalendarDays className="h-8 w-8 text-muted-foreground" />}
              title="No tasks scheduled"
              description="Add tasks with due dates to see them on your calendar."
              className="py-6"
            />
          )}
          <MonthGrid
            year={displayMonth.getFullYear()}
            month={displayMonth.getMonth()}
            tasks={tasks}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
          />
        </CardContent>
      </Card>

      <DayDetail
        date={selectedDate}
        tasks={selectedDateTasks}
        open={selectedDate !== null}
        onClose={() => setSelectedDate(null)}
      />
    </div>
  )
}
