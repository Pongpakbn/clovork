"use client"

import { useState, useMemo } from "react"
import { format, startOfMonth, endOfMonth } from "date-fns"
import { trpc } from "@/lib/trpc"
import { MonthGrid, type CalendarTask } from "@/components/calendar/month-grid"
import { DayDetail, type CalendarSession } from "@/components/calendar/day-detail"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { ChevronLeft, ChevronRight, CalendarDays, Target, Flame } from "lucide-react"
import { EmptyState } from "@/components/ui/empty-state"
import { useAuth } from "@/components/providers"
import { GuestGate } from "@/components/guest-gate"

export default function CalendarPage() {
  const { isGuest } = useAuth()
  const [monthOffset, setMonthOffset] = useState(0)
  const [selectedDate, setSelectedDate] = useState<Date | null>(null)

  const now = new Date()
  const displayMonth = new Date(now.getFullYear(), now.getMonth() + monthOffset)
  const monthStart = startOfMonth(displayMonth)
  const monthEnd = endOfMonth(displayMonth)

  const { data: rangeTasks = [] } = trpc.tasks.getByDateRange.useQuery({
    startDate: format(monthStart, "yyyy-MM-dd"),
    endDate: format(monthEnd, "yyyy-MM-dd"),
  }, { enabled: !isGuest })

  const { data: rangeSessions = [] } = trpc.sessions.getByDateRange.useQuery({
    startDate: format(monthStart, "yyyy-MM-dd"),
    endDate: format(monthEnd, "yyyy-MM-dd"),
  }, { enabled: !isGuest })

  const { data: settings } = trpc.settings.get.useQuery(undefined, {
    staleTime: 60_000,
    enabled: !isGuest,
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

  const sessionsByDate = useMemo(() => {
    const map = new Map<string, CalendarSession[]>()
    for (const s of rangeSessions) {
      const dateVal = new Date(s.startedAt as unknown as string)
      const key = format(dateVal, "yyyy-MM-dd")
      const existing = map.get(key) ?? []
      existing.push({
        id: s.id,
        type: s.type as "work" | "short_break" | "long_break",
        durationMinutes: s.durationMinutes,
        startedAt: dateVal,
        completedAt: s.completedAt ? new Date(s.completedAt as unknown as string) : null,
      })
      map.set(key, existing)
    }
    return map
  }, [rangeSessions])

  const workSessionsByDate = useMemo(() => {
    const map = new Map<string, number>()
    for (const s of rangeSessions) {
      if (s.type === "work") {
        const key = format(new Date(s.startedAt), "yyyy-MM-dd")
        map.set(key, (map.get(key) ?? 0) + 1)
      }
    }
    return map
  }, [rangeSessions])

  const selectedDateTasks = useMemo(() => {
    if (!selectedDate) return []
    const key = format(selectedDate, "yyyy-MM-dd")
    return tasks.filter(t => t.dueDate === key)
  }, [selectedDate, tasks])

  const selectedDateSessions = useMemo(() => {
    if (!selectedDate) return []
    const key = format(selectedDate, "yyyy-MM-dd")
    return sessionsByDate.get(key) ?? []
  }, [selectedDate, sessionsByDate])

  const totalEstimated = tasks.reduce((sum, t) => sum + (t.pomodorosEstimate ?? 0), 0)
  const totalSessions = rangeSessions.filter(s => s.type === "work").length
  const dailyGoal = settings?.dailyPomodoroGoal ?? 8

  return (
    <GuestGate title="Sign in to view calendar" description="Track your tasks and sessions on a calendar">
    <div className="space-y-4">
      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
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
              <Flame className="h-3.5 w-3.5 text-green-500" />
              <span className="text-xs">Sessions</span>
            </div>
            <p className="text-xl font-bold">{totalSessions}</p>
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
          {tasks.length === 0 && rangeSessions.length === 0 && (
            <EmptyState
              icon={<CalendarDays className="h-8 w-8 text-muted-foreground" />}
              title="No activity this month"
              description="Complete sessions to see them on your calendar."
              className="py-6"
            />
          )}
          <MonthGrid
            year={displayMonth.getFullYear()}
            month={displayMonth.getMonth()}
            tasks={tasks}
            workSessionsByDate={workSessionsByDate}
            dailyGoal={dailyGoal}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
          />
        </CardContent>
      </Card>

      <DayDetail
        date={selectedDate}
        tasks={selectedDateTasks}
        sessions={selectedDateSessions}
        open={selectedDate !== null}
        onClose={() => setSelectedDate(null)}
      />
    </div>
    </GuestGate>
  )
}
