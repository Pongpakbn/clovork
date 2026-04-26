"use client"

import { trpc } from "@/lib/trpc"
import { cn } from "@/lib/utils"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, getDay } from "date-fns"

interface CalendarViewProps {
  year?: number
  month?: number
}

export function CalendarView({ year, month }: CalendarViewProps) {
  const now = new Date()
  const targetYear = year ?? now.getFullYear()
  const targetMonth = month ?? now.getMonth()

  const { data: monthData = [] } = trpc.stats.getMonth.useQuery({
    year: targetYear,
    month: targetMonth,
  })

  const monthStart = startOfMonth(new Date(targetYear, targetMonth))
  const monthEnd = endOfMonth(monthStart)
  const days = eachDayOfInterval({ start: monthStart, end: monthEnd })

  const startDayOfWeek = getDay(monthStart) // 0=Sun
  const dataByDate = new Map(monthData.map(d => [d.date, d]))

  const getLevel = (count: number) => {
    if (count === 0) return 0
    if (count <= 2) return 1
    if (count <= 5) return 2
    return 3
  }

  const levelColors = [
    "bg-muted/30",
    "bg-green-200 dark:bg-green-900",
    "bg-green-400 dark:bg-green-700",
    "bg-green-600 dark:bg-green-500",
  ]

  const weekDays = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"]

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">{format(monthStart, "MMMM yyyy")}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-7 gap-1 text-center">
          {weekDays.map(d => (
            <div key={d} className="text-xs text-muted-foreground font-medium py-1">{d}</div>
          ))}
          {/* Empty cells before month start */}
          {Array.from({ length: startDayOfWeek }).map((_, i) => (
            <div key={`empty-${i}`} />
          ))}
          {days.map(day => {
            const dateStr = format(day, "yyyy-MM-dd")
            const stat = dataByDate.get(dateStr)
            const count = stat?.totalPomodoros ?? 0
            const level = getLevel(count)
            const isToday = isSameDay(day, now)

            return (
              <div
                key={dateStr}
                className="flex flex-col items-center gap-0.5 py-1"
              >
                <span className={`text-xs ${isToday ? "font-bold" : "text-muted-foreground"}`}>
                  {format(day, "d")}
                </span>
                <div
                  className={cn(
                    "w-5 h-5 rounded-sm transition-all",
                    levelColors[level],
                    isToday && "ring-2 ring-primary"
                  )}
                  title={`${count} pomodoro${count !== 1 ? "s" : ""}`}
                />
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}
