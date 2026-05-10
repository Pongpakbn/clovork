"use client"

import { useMemo } from "react"
import {
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  addDays,
  isSameMonth,
  isSameDay,
  format,
} from "date-fns"
import { DayCell } from "./day-cell"

export interface CalendarTask {
  id: string
  title: string
  columnId: string
  dueDate: string | null
  pomodorosEstimate: number | null
  pomodorosCompleted: number | null
}

interface MonthGridProps {
  year: number
  month: number
  tasks: CalendarTask[]
  selectedDate: Date | null
  onSelectDate: (date: Date) => void
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

export function MonthGrid({ year, month, tasks, selectedDate, onSelectDate }: MonthGridProps) {
  const weeks = useMemo(() => {
    const monthStart = startOfMonth(new Date(year, month))
    const calStart = startOfWeek(monthStart, { weekStartsOn: 1 })
    const calEnd = endOfWeek(endOfMonth(monthStart), { weekStartsOn: 1 })

    const days: Date[] = []
    let day = calStart
    while (day <= calEnd) {
      days.push(day)
      day = addDays(day, 1)
    }

    const rows: Date[][] = []
    for (let i = 0; i < days.length; i += 7) {
      rows.push(days.slice(i, i + 7))
    }
    return rows
  }, [year, month])

  const tasksByDate = useMemo(() => {
    const map = new Map<string, CalendarTask[]>()
    for (const task of tasks) {
      if (!task.dueDate) continue
      const key = format(new Date(task.dueDate), "yyyy-MM-dd")
      const existing = map.get(key) ?? []
      existing.push(task)
      map.set(key, existing)
    }
    return map
  }, [tasks])

  const today = new Date()
  const monthStart = new Date(year, month, 1)

  return (
    <div>
      {/* Weekday headers */}
      <div className="grid grid-cols-7 gap-1 mb-1">
        {WEEKDAYS.map(d => (
          <div key={d} className="text-center text-xs font-medium text-muted-foreground py-2">
            {d}
          </div>
        ))}
      </div>

      {/* Calendar grid */}
      <div className="space-y-1">
        {weeks.map((week, wi) => (
          <div key={wi} className="grid grid-cols-7 gap-1">
            {week.map(day => {
              const dateKey = format(day, "yyyy-MM-dd")
              const dayTasks = tasksByDate.get(dateKey) ?? []
              return (
                <DayCell
                  key={dateKey}
                  date={day}
                  isCurrentMonth={isSameMonth(day, monthStart)}
                  isToday={isSameDay(day, today)}
                  tasks={dayTasks}
                  selected={selectedDate ? isSameDay(day, selectedDate) : false}
                  onClick={() => onSelectDate(day)}
                />
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}
