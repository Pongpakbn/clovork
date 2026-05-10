"use client"

import { useState } from "react"
import { trpc } from "@/lib/trpc"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { BadgeGrid } from "@/components/achievements/badge-grid"
import { CalendarView } from "@/components/stats/calendar-view"
import { WeeklyReview } from "@/components/stats/weekly-review"
import { format } from "date-fns"
import { Flame, Clock, Target, Download, ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { toast } from "sonner"

type Tab = "week" | "month" | "year"

export default function StatsPage() {
  const [tab, setTab] = useState<Tab>("week")
  const [monthOffset, setMonthOffset] = useState(0)
  const [yearOffset, setYearOffset] = useState(0)

  const now = new Date()
  const displayMonth = new Date(now.getFullYear(), now.getMonth() - monthOffset)
  const displayYear = now.getFullYear() - yearOffset

  const { data: today } = trpc.stats.getToday.useQuery()
  const { data: week = [] } = trpc.stats.getWeek.useQuery()
  const { data: monthData = [] } = trpc.stats.getMonth.useQuery({
    year: displayMonth.getFullYear(),
    month: displayMonth.getMonth(),
  })
  const { data: yearData = [] } = trpc.stats.getYear.useQuery({ year: displayYear })
  const { data: streakData } = trpc.stats.getStreak.useQuery()
  const { data: settings } = trpc.settings.get.useQuery(undefined, { staleTime: Infinity })

  const exportCSV = trpc.sessions.exportCSV.useMutation({
    onSuccess: ({ csv }) => {
      const blob = new Blob([csv], { type: "text/csv" })
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `poromodo-sessions-${format(new Date(), "yyyy-MM-dd")}.csv`
      a.click()
      URL.revokeObjectURL(url)
      toast.success("CSV exported")
    },
    onError: () => toast.error("Export failed"),
  })

  const weekTotal = week.reduce((acc, day) => acc + (day.totalPomodoros ?? 0), 0)
  const monthTotal = monthData.reduce((acc, d) => acc + (d.totalPomodoros ?? 0), 0)
  const yearTotal = yearData.reduce((acc, d) => acc + (d.totalPomodoros ?? 0), 0)
  const maxPomodoros = Math.max(...week.map(d => d.totalPomodoros ?? 0), 1)

  const weeklyGoal = settings?.weeklyPomodoroGoal ?? 40
  const weeklyProgress = weeklyGoal > 0 ? Math.min((weekTotal / weeklyGoal) * 100, 100) : 0
  const dailyGoal = settings?.dailyPomodoroGoal ?? 8

  return (
    <div className="space-y-4">
      {/* Export + Tab switcher */}
      <div className="flex items-center justify-between">
        <div className="flex gap-1 bg-muted rounded-lg p-1">
          {([["week", "7 Days"], ["month", "Month"], ["year", "Year"]] as const).map(([t, label]) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-all ${
                tab === t ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <Button
          variant="outline"
          size="sm"
          className="text-xs h-7 gap-1"
          onClick={() => exportCSV.mutate()}
          disabled={exportCSV.isPending}
        >
          <Download className="h-3 w-3" />
          CSV
        </Button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-3">
        <Card className={streakData?.streak ? "border-orange-200 dark:border-orange-900" : ""}>
          <CardContent className="pt-3">
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <Flame className={streakData?.streak ? "h-3.5 w-3.5 text-orange-500 fill-orange-500" : "h-3.5 w-3.5"} />
              <span className="text-xs">Streak</span>
            </div>
            <p className="text-2xl font-bold">{streakData?.streak ?? 0} <span className="text-xs font-normal text-muted-foreground">days</span></p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-3">
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <Flame className="h-3.5 w-3.5 text-orange-500" />
              <span className="text-xs">Today</span>
            </div>
            <p className="text-2xl font-bold">{today?.totalPomodoros ?? 0} <span className="text-xs font-normal text-muted-foreground">{today?.totalWorkMinutes ?? 0} min</span></p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-3">
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <Target className="h-3.5 w-3.5 text-blue-500" />
              <span className="text-xs">{tab === "week" ? "Week" : tab === "month" ? "Month" : "Year"}</span>
            </div>
            <p className="text-2xl font-bold">{tab === "week" ? weekTotal : tab === "month" ? monthTotal : yearTotal}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-3">
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <Clock className="h-3.5 w-3.5 text-green-500" />
              <span className="text-xs">Avg/Day</span>
            </div>
            <p className="text-2xl font-bold">{weekTotal > 0 ? (weekTotal / 7).toFixed(1) : "0"}</p>
          </CardContent>
        </Card>
      </div>

      {/* Weekly goal */}
      <Card>
        <CardContent className="pt-3 pb-3 space-y-2">
          <div className="flex justify-between text-xs">
            <span className="text-muted-foreground">Weekly Goal</span>
            <span className="font-mono">{weekTotal}/{weeklyGoal}</span>
          </div>
          <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
            <div className="h-full rounded-full bg-green-500 transition-all" style={{ width: `${weeklyProgress}%` }} />
          </div>
        </CardContent>
      </Card>

      {/* Week chart */}
      {tab === "week" && (
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-end gap-2 h-32">
              {week.map((day, i) => {
                const height = maxPomodoros > 0 ? ((day.totalPomodoros ?? 0) / maxPomodoros) * 100 : 0
                const isToday = i === week.length - 1
                return (
                  <div key={day.id} className="flex-1 flex flex-col items-center gap-1">
                    <div className="w-full flex flex-col items-center justify-end h-24">
                      <div
                        className={`w-full max-w-10 rounded-t transition-all ${isToday ? "bg-primary" : "bg-muted-foreground/20"}`}
                        style={{ height: `${Math.max(height, 4)}%` }}
                      />
                    </div>
                    <span className={`text-[10px] ${isToday ? "font-bold" : "text-muted-foreground"}`}>
                      {format(new Date(day.date), "EEE")}
                    </span>
                    <span className="text-[10px] text-muted-foreground">{day.totalPomodoros ?? 0}</span>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Month view */}
      {tab === "month" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Button variant="ghost" size="sm" onClick={() => setMonthOffset(o => o + 1)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-sm font-medium">{format(displayMonth, "MMMM yyyy")}</span>
            <Button variant="ghost" size="sm" onClick={() => setMonthOffset(o => Math.max(0, o - 1))} disabled={monthOffset === 0}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <CalendarView year={displayMonth.getFullYear()} month={displayMonth.getMonth()} />
        </div>
      )}

      {/* Year view */}
      {tab === "year" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Button variant="ghost" size="sm" onClick={() => setYearOffset(o => o + 1)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-sm font-medium">{displayYear}</span>
            <Button variant="ghost" size="sm" onClick={() => setYearOffset(o => Math.max(0, o - 1))} disabled={yearOffset === 0}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <Card>
            <CardContent className="p-4">
              <div className="grid grid-cols-4 gap-2">
                {yearData.map(m => {
                  const monthNames = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]
                  const level = m.totalPomodoros === 0 ? 0 : m.totalPomodoros <= 20 ? 1 : m.totalPomodoros <= 60 ? 2 : 3
                  const colors = ["bg-muted/30", "bg-green-200 dark:bg-green-900", "bg-green-400 dark:bg-green-700", "bg-green-600 dark:bg-green-500"]
                  return (
                    <div key={m.month} className="flex flex-col items-center gap-1 p-2 rounded-lg bg-muted/20">
                      <span className="text-[10px] font-medium">{monthNames[m.month]}</span>
                      <div className={`w-full h-6 rounded ${colors[level]}`} title={`${m.totalPomodoros} pomodoros`} />
                      <span className="text-[10px] text-muted-foreground">{m.totalPomodoros}</span>
                    </div>
                  )
                })}
              </div>
              <p className="text-[10px] text-muted-foreground mt-3 text-center">{yearTotal} pomodoros in {displayYear}</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Weekly review */}
      <WeeklyReview />

      {/* Achievements */}
      <BadgeGrid />
    </div>
  )
}
